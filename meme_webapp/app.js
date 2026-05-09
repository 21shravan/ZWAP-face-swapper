import { Client, handle_file } from "https://cdn.jsdelivr.net/npm/@gradio/client/dist/index.min.js";

const memeUpload = document.getElementById('meme-upload');
const faceUpload = document.getElementById('face-upload');
const memePreview = document.getElementById('meme-preview');
const facePreview = document.getElementById('face-preview');
const swapBtn = document.getElementById('swap-btn');
const statusMessage = document.getElementById('status-message');
const loader = document.querySelector('.loader');
const btnText = document.querySelector('.btn-text');

const editorControls = document.getElementById('editor-controls');
const canvasWrapper = document.getElementById('canvas-wrapper');
const emptyState = document.getElementById('canvas-empty-state');
const addTextBtn = document.getElementById('add-text-btn');
const downloadBtn = document.getElementById('download-btn');

let targetMemeFile = null;
let sourceFaceFile = null;
let fabricCanvas = null;

// Initialize Defaults
window.addEventListener('DOMContentLoaded', () => {
    // Load defaults UI
    memePreview.style.backgroundImage = `url(assets/default_meme.png)`;
    memePreview.classList.add('has-image');
    
    facePreview.style.backgroundImage = `url(assets/default_face.png)`;
    facePreview.classList.add('has-image');

    loadDefaultFiles();
});

async function loadDefaultFiles() {
    try {
        const outRes = await fetch('assets/default_output.png');
        const outBlob = await outRes.blob();
        const outUrl = URL.createObjectURL(outBlob);
        initializeEditor(outUrl, false);

        const memeRes = await fetch('assets/default_meme.png');
        const memeBlob = await memeRes.blob();
        targetMemeFile = new File([memeBlob], 'default_meme.png', { type: 'image/png' });

        const faceRes = await fetch('assets/default_face.png');
        const faceBlob = await faceRes.blob();
        sourceFaceFile = new File([faceBlob], 'default_face.png', { type: 'image/png' });
        
        checkReady();
    } catch (e) {
        console.error('Failed to load default files', e);
    }
}

// Handle Meme Upload
memeUpload.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (file) {
        targetMemeFile = file;
        setPreview(file, memePreview);
        checkReady();
    }
});

// Handle Face Upload
faceUpload.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (file) {
        sourceFaceFile = file;
        setPreview(file, facePreview);
        checkReady();
    }
});

function setPreview(file, previewElement) {
    const reader = new FileReader();
    reader.onload = (e) => {
        previewElement.style.backgroundImage = `url(${e.target.result})`;
        previewElement.textContent = '';
        previewElement.classList.add('has-image');
    };
    reader.readAsDataURL(file);
}

function checkReady() {
    if (targetMemeFile && sourceFaceFile) {
        swapBtn.disabled = false;
    }
}

function setStatus(msg, isError = false) {
    statusMessage.textContent = msg;
    statusMessage.style.color = isError ? '#ef4444' : 'var(--text-muted)';
}

function toggleLoading(isLoading) {
    swapBtn.disabled = isLoading;
    if (isLoading) {
        btnText.classList.add('hidden');
        loader.classList.remove('hidden');
    } else {
        btnText.classList.remove('hidden');
        loader.classList.add('hidden');
    }
}

// ==========================================
// CONFIGURATION
// REPLACE THIS with your Hugging Face Space ID 
// (e.g. "yourusername/faceswapper")
const HUGGINGFACE_SPACE = "21shravan/my-face-swapper";
// ==========================================

// Hugging Face AI Swap Logic
swapBtn.addEventListener('click', async () => {
    if (!targetMemeFile || !sourceFaceFile) return;

    // Validation check removed

    toggleLoading(true);
    setStatus("Connecting to AI server...");

    try {
        const app = await Client.connect(HUGGINGFACE_SPACE);

        setStatus("AI server connected. Analyzing faces (this may take 20-40 seconds)...");

        // In newer Gradio versions, the default API name is the function name!
        const result = await app.predict("/swap_face", [
            handle_file(targetMemeFile),
            handle_file(sourceFaceFile)
        ]);

        setStatus("Face swap complete! Loading into editor...");
        
        let swappedImageUrl = result.data[0];
        if (typeof swappedImageUrl === 'object' && swappedImageUrl.url) {
            swappedImageUrl = swappedImageUrl.url;
        }
        
        initializeEditor(swappedImageUrl);

    } catch (error) {
        console.error("AI Face Swap Error:", error);
        alert(`AI Swap Error: ${error.message}\n\nStack: ${error.stack}`);
        setStatus("AI server asleep. Falling back to manual Sticker mode...", true);

        // Fallback: load meme directly and add face as sticker
        const reader = new FileReader();
        reader.onload = (e) => {
            initializeEditor(e.target.result, true);
        };
        reader.readAsDataURL(targetMemeFile);
    } finally {
        toggleLoading(false);
    }
});

// Canvas Editor Logic
function initializeEditor(imageUrl, isFallback = false) {
    emptyState.classList.add('hidden');
    editorControls.classList.remove('hidden');
    canvasWrapper.innerHTML = '<canvas id="meme-canvas"></canvas>';

    // Create Fabric.js canvas
    fabricCanvas = new fabric.Canvas('meme-canvas');

    // Load image
    fabric.Image.fromURL(imageUrl, (img) => {
        // Calculate scale to fit within our panel max size (e.g. 600px width)
        const maxWidth = Math.min(800, canvasWrapper.clientWidth);
        let scale = 1;
        if (img.width > maxWidth) {
            scale = maxWidth / img.width;
        }

        // Set canvas dimensions
        fabricCanvas.setWidth(img.width * scale);
        fabricCanvas.setHeight(img.height * scale);

        // Set background
        img.set({
            scaleX: scale,
            scaleY: scale,
            originX: 'left',
            originY: 'top'
        });

        fabricCanvas.setBackgroundImage(img, fabricCanvas.renderAll.bind(fabricCanvas));

        if (isFallback && sourceFaceFile) {
            const faceReader = new FileReader();
            faceReader.onload = (fe) => {
                fabric.Image.fromURL(fe.target.result, (faceImg) => {
                    // Scale face down so it fits reasonably inside the canvas
                    faceImg.scaleToWidth(150);
                    faceImg.set({
                        left: fabricCanvas.width / 2,
                        top: fabricCanvas.height / 2,
                        originX: 'center',
                        originY: 'center',
                        borderColor: '#6366f1',
                        cornerColor: '#6366f1',
                        cornerSize: 12,
                        transparentCorners: false
                    });
                    fabricCanvas.add(faceImg);
                    fabricCanvas.setActiveObject(faceImg);
                    setStatus("Manual Mode: Drag and resize the face over the meme.");
                });
            };
            faceReader.readAsDataURL(sourceFaceFile);
        } else {
            setStatus("Ready! You can add text to your meme.");
        }
    }, { crossOrigin: 'anonymous' });
}

// Add Text Logic
addTextBtn.addEventListener('click', () => {
    if (!fabricCanvas) return;

    const text = new fabric.IText('TOP TEXT', {
        left: fabricCanvas.width / 2,
        top: 40,
        fontFamily: 'Impact',
        fontSize: 50,
        fill: '#ffffff',
        stroke: '#000000',
        strokeWidth: 2,
        originX: 'center',
        originY: 'center',
        textAlign: 'center',
        fontWeight: 'bold'
    });

    fabricCanvas.add(text);
    fabricCanvas.setActiveObject(text);
    fabricCanvas.renderAll();
});

// Download Logic
downloadBtn.addEventListener('click', () => {
    if (!fabricCanvas) return;

    // Deselect objects to remove bounding boxes
    fabricCanvas.discardActiveObject();
    fabricCanvas.renderAll();

    const dataURL = fabricCanvas.toDataURL({
        format: 'png',
        quality: 1
    });

    const link = document.createElement('a');
    link.download = 'deepfake_meme.png';
    link.href = dataURL;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
});
