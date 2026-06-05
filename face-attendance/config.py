import os

DATA_DIR = os.environ.get("DATA_DIR", ".")
STUDENT_IMAGES_DIR = os.path.join(DATA_DIR, "student_images")
ATTENDANCE_FILE = os.path.join(DATA_DIR, "attendance.csv")
