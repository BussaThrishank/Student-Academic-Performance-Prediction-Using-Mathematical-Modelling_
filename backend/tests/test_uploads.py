import io
import pandas as pd


def test_template_downloads(auth_client):
    csv_res = auth_client.get("/api/uploads/template?format=csv")
    assert csv_res.status_code == 200
    assert b"student_id,student_name,department" in csv_res.data

    xlsx_res = auth_client.get("/api/uploads/template?format=xlsx")
    assert xlsx_res.status_code == 200
    assert len(xlsx_res.data) > 100


def test_csv_preview_validation_and_commit(auth_client):
    csv_content = (
        "student_id,student_name,department,branch,semester,section,attendance,internal_marks,assignment_marks,quiz_marks,previous_marks,final_marks\n"
        "CS101,Valid Student,Computer Science,CSE,4,A,90,82,85,80,78,\n"
        "CS102,Bad Attendance,Computer Science,CSE,4,A,150,82,85,80,78,\n"
        "CS101,Duplicate In File,Computer Science,CSE,4,A,80,70,70,70,70,\n"
    )
    res = auth_client.post(
        "/api/uploads/preview",
        data={
            "upload_type": "students",
            "file": (io.BytesIO(csv_content.encode("utf-8")), "batch.csv"),
        },
        content_type="multipart/form-data",
    )
    assert res.status_code == 200
    data = res.get_json()
    assert data["total_rows"] == 3
    assert data["valid_count"] == 1
    assert data["error_count"] == 2
    assert len(data["errors"]) == 2

    # Confirm valid rows
    commit_res = auth_client.post("/api/uploads", json={"upload_token": data["upload_token"]})
    assert commit_res.status_code == 201
    summary = commit_res.get_json()["summary"]
    assert summary["successful_rows"] == 1
    assert summary["failed_rows"] == 2

    # History endpoint records it
    hist = auth_client.get("/api/uploads/history").get_json()["history"]
    assert len(hist) == 1
    assert hist[0]["filename"] == "batch.csv"


def test_excel_upload_and_invalid_extension(auth_client):
    # Invalid extension
    bad = auth_client.post(
        "/api/uploads/preview",
        data={"file": (io.BytesIO(b"hello"), "malware.exe")},
        content_type="multipart/form-data",
    )
    assert bad.status_code == 400

    # Valid XLSX file
    df = pd.DataFrame(
        [
            {
                "student_id": "EX101",
                "student_name": "Excel Student",
                "department": "Electronics",
                "branch": "ECE",
                "semester": 4,
                "section": "B",
                "attendance": 86,
                "internal_marks": 75,
                "assignment_marks": 80,
                "quiz_marks": 74,
                "previous_marks": 72,
                "final_marks": None,
            }
        ]
    )
    buf = io.BytesIO()
    with pd.ExcelWriter(buf, engine="openpyxl") as writer:
        df.to_excel(writer, index=False)
    buf.seek(0)

    res = auth_client.post(
        "/api/uploads",
        data={"upload_type": "students", "file": (buf, "students.xlsx")},
        content_type="multipart/form-data",
    )
    assert res.status_code == 201
    assert res.get_json()["summary"]["successful_rows"] == 1
