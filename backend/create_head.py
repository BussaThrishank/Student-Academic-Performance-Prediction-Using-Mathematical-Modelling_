"""
CLI utility to initialize or promote the Head (Department Admin) account locally.
Usage:
  cd backend && .venv/bin/python create_head.py
"""

import getpass
from app import create_app
from app.extensions import bcrypt, db
from app.models import Lecturer
from app.utils.validators import validate_email


def main():
    app = create_app()
    with app.app_context():
        print("=== Initialize Head Account ===")
        name = input("Head Full Name: ").strip()
        email = input("Head Institutional Email: ").strip().lower()
        if not name or len(name) < 2:
            print("Error: Name must be at least 2 characters.")
            return
        if not validate_email(email):
            print("Error: Invalid email format.")
            return

        password = getpass.getpass("Password (min 8 characters): ")
        confirm = getpass.getpass("Confirm Password: ")
        if len(password) < 8:
            print("Error: Password must be at least 8 characters.")
            return
        if password != confirm:
            print("Error: Passwords do not match.")
            return

        pw_hash = bcrypt.generate_password_hash(password).decode("utf-8")
        existing = Lecturer.query.filter_by(email=email).first()
        if existing:
            existing.name = name
            existing.password_hash = pw_hash
            existing.role = "head"
            db.session.commit()
            print(f"Updated and promoted '{email}' to Head.")
        else:
            head = Lecturer(name=name, email=email, password_hash=pw_hash, role="head")
            db.session.add(head)
            db.session.commit()
            print(f"Created Head account '{email}'.")


if __name__ == "__main__":
    main()
