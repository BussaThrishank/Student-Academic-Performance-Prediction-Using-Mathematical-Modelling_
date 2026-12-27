from app.models import Lecturer, ModelHistory, Prediction, Student, TrainingRecord
from seed_demo import seed_demo_data


def test_seed_demo_populates_model_and_students_without_lecturers(app):
    result = seed_demo_data(app=app)
    assert result["seeded"] is True
    assert result["synthetic_training_records"] == 240
    assert result["students_imported"] == 25

    with app.app_context():
        assert Lecturer.query.count() == 0
        assert TrainingRecord.query.filter_by(source_type="synthetic").count() == 240
        assert Student.query.count() == 25
        assert Prediction.query.count() == 25
        active = ModelHistory.query.filter_by(is_active=True).first()
        assert active is not None
        assert active.dataset_type == "synthetic"

    # Second run is idempotent
    second = seed_demo_data(app=app)
    assert second["seeded"] is False
