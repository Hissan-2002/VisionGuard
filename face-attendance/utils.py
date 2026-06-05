import face_recognition
import cv2
import numpy as np
import os
from datetime import datetime
import pandas as pd
from config import STUDENT_IMAGES_DIR, ATTENDANCE_FILE

def find_encodings(images):
    """
    Find 128-dimension face encodings for a list of images.
    """
    encode_list = []
    for img in images:
        img = cv2.cvtColor(img, cv2.COLOR_BGR2RGB)
        try:
            encode = face_recognition.face_encodings(img)[0]
            encode_list.append(encode)
        except IndexError:
            print("Warning: A face was not detected in one of the reference images.")
    return encode_list

def mark_attendance(name):
    """
    Logs attendance to attendance.csv.
    Prevents duplicate entries for the same day.
    """
    now = datetime.now()
    dt_string = now.strftime('%Y-%m-%d %H:%M:%S')

    os.makedirs(os.path.dirname(ATTENDANCE_FILE) or ".", exist_ok=True)

    if not os.path.exists(ATTENDANCE_FILE):
        df = pd.DataFrame(columns=['Name', 'Time'])
        df.to_csv(ATTENDANCE_FILE, index=False)

    df = pd.read_csv(ATTENDANCE_FILE)

    today = now.strftime('%Y-%m-%d')
    already_marked = False

    if not df.empty:
        today_attendance = df[df['Time'].str.contains(today)]
        if name in today_attendance['Name'].values:
            already_marked = True

    if not already_marked:
        new_row = {'Name': name, 'Time': dt_string}
        df = pd.concat([df, pd.DataFrame([new_row])], ignore_index=True)
        df.to_csv(ATTENDANCE_FILE, index=False)
        print(f"Attendance marked for: {name}")
        return True
    return False

def load_student_images(path=None):
    """
    Loads images from the student_images folder and returns images and names.
    """
    path = path or STUDENT_IMAGES_DIR
    images = []
    class_names = []
    if not os.path.exists(path):
        os.makedirs(path, exist_ok=True)
        return images, class_names
    my_list = os.listdir(path)
    print(f"Found {len(my_list)} files in {path}")

    for cl in my_list:
        if cl.lower().endswith(('.jpg', '.jpeg', '.png')):
            cur_img = cv2.imread(os.path.join(path, cl))
            if cur_img is not None:
                images.append(cur_img)
                class_names.append(os.path.splitext(cl)[0])

    return images, class_names

def decode_image(image_bytes):
    """Decode uploaded JPEG/PNG bytes to a BGR numpy array."""
    nparr = np.frombuffer(image_bytes, np.uint8)
    frame = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
    if frame is None:
        raise ValueError("Could not decode image")
    return frame

def recognize_faces(frame, known_encodings, known_names, scale=0.25, threshold=0.50):
    """
    Detect and identify faces in a frame.
    Returns list of {name, box, marked, confidence}.
    box is [top, right, bottom, left] in original frame coordinates.
    """
    img_small = cv2.resize(frame, (0, 0), None, scale, scale)
    img_small = cv2.cvtColor(img_small, cv2.COLOR_BGR2RGB)

    faces_cur_frame = face_recognition.face_locations(img_small)
    encodes_cur_frame = face_recognition.face_encodings(img_small, faces_cur_frame)

    results = []
    inv_scale = int(1 / scale)

    for encode_face, face_loc in zip(encodes_cur_frame, faces_cur_frame):
        top, right, bottom, left = face_loc
        top *= inv_scale
        right *= inv_scale
        bottom *= inv_scale
        left *= inv_scale

        if not known_encodings:
            results.append({
                "name": "UNKNOWN",
                "box": [top, right, bottom, left],
                "marked": False,
                "confidence": 0.0,
            })
            continue

        matches = face_recognition.compare_faces(known_encodings, encode_face)
        face_dis = face_recognition.face_distance(known_encodings, encode_face)
        match_index = int(np.argmin(face_dis))
        confidence = float(1 - face_dis[match_index])

        if matches[match_index] and face_dis[match_index] < threshold:
            name = known_names[match_index].upper()
            marked = mark_attendance(name)
            results.append({
                "name": name,
                "box": [top, right, bottom, left],
                "marked": marked,
                "confidence": confidence,
            })
        else:
            results.append({
                "name": "UNKNOWN",
                "box": [top, right, bottom, left],
                "marked": False,
                "confidence": confidence,
            })

    return results

def save_student_image(name, frame):
    """Save a registration frame and return the file path."""
    os.makedirs(STUDENT_IMAGES_DIR, exist_ok=True)
    filename = f"{name.replace(' ', '_')}.jpg"
    filepath = os.path.join(STUDENT_IMAGES_DIR, filename)
    cv2.imwrite(filepath, frame)
    return filepath
