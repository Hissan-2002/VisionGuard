import os
import face_recognition
import cv2
from fastapi import FastAPI, UploadFile, File, Form
from fastapi.middleware.cors import CORSMiddleware
import pandas as pd
from utils import (
    find_encodings,
    load_student_images,
    decode_image,
    recognize_faces,
    save_student_image,
)
from config import STUDENT_IMAGES_DIR, ATTENDANCE_FILE
from contextlib import asynccontextmanager

known_encodings = []
known_names = []

def load_data():
    global known_encodings, known_names
    images, names = load_student_images()
    known_encodings = find_encodings(images)
    known_names = names
    print(f"Loaded {len(known_names)} students.")

@asynccontextmanager
async def lifespan(app: FastAPI):
    os.makedirs(STUDENT_IMAGES_DIR, exist_ok=True)
    load_data()
    yield

app = FastAPI(lifespan=lifespan)

cors_origins = os.environ.get("CORS_ORIGINS", "*")
allow_origins = ["*"] if cors_origins == "*" else [o.strip() for o in cors_origins.split(",")]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allow_origins,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/health")
async def health():
    return {"status": "ok", "students_loaded": len(known_names)}

@app.get("/attendance")
async def get_attendance():
    if os.path.exists(ATTENDANCE_FILE):
        return pd.read_csv(ATTENDANCE_FILE).to_dict(orient='records')
    return []

@app.get("/students")
async def get_students():
    if not os.path.exists(STUDENT_IMAGES_DIR):
        return []
    students = []
    for f in os.listdir(STUDENT_IMAGES_DIR):
        if f.lower().endswith(('.jpg', '.jpeg', '.png')):
            name = os.path.splitext(f)[0].replace('_', ' ').upper()
            students.append(name)
    return sorted(students)

@app.delete("/students/{name}")
async def delete_student(name: str):
    filename = name.replace(' ', '_')
    for ext in ['.jpg', '.jpeg', '.png']:
        filepath = os.path.join(STUDENT_IMAGES_DIR, filename + ext)
        if os.path.exists(filepath):
            os.remove(filepath)
            load_data()
            return {"status": "success", "message": f"Student {name} removed."}
    return {"status": "error", "message": "Student not found."}

@app.post("/reload")
async def reload_system():
    load_data()
    return {"status": "success", "message": "System data reloaded from disk."}

@app.post("/recognize")
async def recognize_frame(file: UploadFile = File(...)):
    """Accept a webcam frame from the browser and return detected faces."""
    contents = await file.read()
    try:
        frame = decode_image(contents)
    except ValueError:
        return {"status": "error", "message": "Invalid image", "faces": []}

    faces = recognize_faces(frame, known_encodings, known_names)
    return {"status": "success", "faces": faces}

@app.post("/register_capture")
async def register_capture(
    name: str = Form(...),
    file: UploadFile = File(...),
):
    """Register a student using a frame captured from the browser webcam."""
    contents = await file.read()
    try:
        frame = decode_image(contents)
    except ValueError:
        return {"status": "error", "message": "Invalid image."}

    rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
    locations = face_recognition.face_locations(rgb)
    if not locations:
        return {"status": "error", "message": "No face detected. Position the student in frame."}

    clean_name = name.strip()
    if not clean_name:
        return {"status": "error", "message": "Name is required."}

    save_student_image(clean_name, frame)
    load_data()
    return {"status": "success", "message": f"Student {clean_name} registered!"}

@app.get("/stats")
async def get_stats():
    if os.path.exists(ATTENDANCE_FILE) and os.path.getsize(ATTENDANCE_FILE) > 0:
        try:
            df = pd.read_csv(ATTENDANCE_FILE)
            return {
                "total_logs": len(df),
                "unique_students": df['Name'].nunique(),
                "last_entry": df.iloc[-1]['Name'] if not df.empty else "None"
            }
        except Exception:
            pass
    return {"total_logs": 0, "unique_students": 0, "last_entry": "None"}

if __name__ == "__main__":
    import uvicorn
    port = int(os.environ.get("PORT", 8000))
    uvicorn.run(app, host="0.0.0.0", port=port)
