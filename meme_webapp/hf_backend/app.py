import gradio as gr
import cv2
import numpy as np
import os
from huggingface_hub import hf_hub_download
import insightface
from insightface.app import FaceAnalysis

print("Downloading/Loading Inswapper model...")
model_path = hf_hub_download(repo_id="ezioruan/inswapper_128.onnx", filename="inswapper_128.onnx")

print("Initializing FaceAnalysis...")
app = FaceAnalysis(name='buffalo_l')
app.prepare(ctx_id=0, det_size=(640, 640))

print("Initializing Face Swapper...")
swapper = insightface.model_zoo.get_model(model_path, download=False, download_zip=False)

def swap_face(target_img, source_img):
    if target_img is None or source_img is None:
        return None
    
    # Handle potential RGBA images from Gradio
    def to_bgr(img):
        if img.shape[2] == 4:
            return cv2.cvtColor(img, cv2.COLOR_RGBA2BGR)
        return cv2.cvtColor(img, cv2.COLOR_RGB2BGR)

    target_img = to_bgr(target_img)
    source_img = to_bgr(source_img)
    
    # Detect faces
    source_faces = app.get(source_img)
    if len(source_faces) == 0:
        return cv2.cvtColor(target_img, cv2.COLOR_BGR2RGB) # Return original if no face found
        
    target_faces = app.get(target_img)
    if len(target_faces) == 0:
        return cv2.cvtColor(target_img, cv2.COLOR_BGR2RGB)

    # Use the first face found in the source image
    source_face = source_faces[0]
    
    res = target_img.copy()
    # Replace all faces in target image with the source face
    for face in target_faces:
        res = swapper.get(res, face, source_face, paste_back=True)
        
    return cv2.cvtColor(res, cv2.COLOR_BGR2RGB)

# Create Gradio Interface
iface = gr.Interface(
    fn=swap_face,
    inputs=[
        gr.Image(label="Target Meme"),
        gr.Image(label="Source Face")
    ],
    outputs=gr.Image(label="Swapped Result"),
    title="Meme Face Swapper API",
    description="Private Backend for Meme Face Swapper Webapp"
)

if __name__ == "__main__":
    iface.launch(server_name="0.0.0.0", server_port=7860)
