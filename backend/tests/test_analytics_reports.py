def test_analytics_and_reports(auth_client):
    # Train synthetic demo model first
    auth_client.post(
        "/api/model/train",
        json={"dataset_type": "synthetic", "generate_demo": True, "demo_sample_size": 100},
    )

    # Add two students (auto-predicted)
    s1 = auth_client.post(
        "/api/students",
        json={
            "student_id": "AN01",
            "student_name": "High Performer",
            "department": "CSE",
            "branch": "CSE",
            "semester": 4,
            "section": "A",
            "attendance": 95,
            "internal_marks": 92,
            "assignment_marks": 94,
            "quiz_marks": 90,
            "previous_marks": 91,
        },
    ).get_json()["student"]

    auth_client.post(
        "/api/students",
        json={
            "student_id": "AN02",
            "student_name": "Support Student",
            "department": "CSE",
            "branch": "CSE",
            "semester": 4,
            "section": "B",
            "attendance": 42,
            "internal_marks": 25,
            "assignment_marks": 30,
            "quiz_marks": 20,
            "previous_marks": 28,
        },
    )

    ov = auth_client.get("/api/analytics/overview").get_json()
    assert ov["kpis"]["total_students"] == 2
    assert ov["kpis"]["predicted_students"] == 2
    assert ov["kpis"]["students_requiring_support"] >= 1

    perf = auth_client.get("/api/analytics/performance").get_json()
    assert len(perf["predicted_by_student"]) == 2
    assert len(perf["class_comparison"]) == 2

    dist = auth_client.get("/api/analytics/distribution").get_json()
    assert sum(b["count"] for b in dist["score_distribution"]) == 2

    # Student CSV & PDF reports
    scsv = auth_client.get(f"/api/reports/students/{s1['id']}?format=csv")
    assert scsv.status_code == 200
    assert b"AN01" in scsv.data

    spdf = auth_client.get(f"/api/reports/students/{s1['id']}?format=pdf")
    assert spdf.status_code == 200
    assert spdf.data.startswith(b"%PDF-")

    # Class CSV & PDF reports
    ccsv = auth_client.get("/api/reports/class?format=csv&semester=4")
    assert ccsv.status_code == 200
    assert b"AN02" in ccsv.data

    cpdf = auth_client.get("/api/reports/class?format=pdf&semester=4")
    assert cpdf.status_code == 200
    assert cpdf.data.startswith(b"%PDF-")
