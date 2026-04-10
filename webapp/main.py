import os
import shutil
import tempfile
import pathlib
import subprocess
from fastapi import FastAPI, Request, Form, BackgroundTasks, HTTPException
from fastapi.responses import HTMLResponse, FileResponse
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates

app = FastAPI(title="RenderCV Web UI")

# Mount static files and templates
app.mount("/static", StaticFiles(directory="webapp/static"), name="static")
templates = Jinja2Templates(directory="webapp/templates")

def cleanup_temp_dir(dir_path: str):
    """Remove the temporary directory and all its contents unconditionally."""
    shutil.rmtree(dir_path, ignore_errors=True)

@app.get("/", response_class=HTMLResponse)
async def read_root(request: Request):
    """Serves the main HTML interface."""
    return templates.TemplateResponse(request=request, name="index.html")

@app.post("/api/generate")
async def generate_pdf(background_tasks: BackgroundTasks, yaml_content: str = Form(...)):
    """Receives YAML, generates PDF via RenderCV, and returns the file."""
    if not yaml_content.strip():
        raise HTTPException(status_code=400, detail="YAML content cannot be empty.")

    # Create a secure temporary directory
    temp_dir = tempfile.mkdtemp()
    # Ensure it gets deleted after the PDF has been sent
    background_tasks.add_task(cleanup_temp_dir, temp_dir)
    
    try:
        # Write YAML to our temp dir
        yaml_path = pathlib.Path(temp_dir) / "cv.yaml"
        yaml_path.write_text(yaml_content, encoding="utf-8")
        
        import sys
        
        output_dir = pathlib.Path(temp_dir) / "rendercv_output"
        
        env = os.environ.copy()
        src_path = str(pathlib.Path.cwd() / "src")
        env["PYTHONPATH"] = src_path + (os.pathsep + env["PYTHONPATH"] if "PYTHONPATH" in env else "")

        process = subprocess.run(
            [sys.executable, "-m", "rendercv", "render", str(yaml_path), "--output-folder", str(output_dir)],
            capture_output=True,
            text=True,
            env=env
        )
        
        if process.returncode != 0:
            error_details = process.stderr or process.stdout
            raise HTTPException(status_code=400, detail=f"RenderCV Error: {error_details}")
        
        try:
            pdf_file = next(output_dir.glob("*.pdf"))
        except StopIteration:
            raise HTTPException(status_code=500, detail="PDF generation succeeded but file was not found in output directory.")
            
        return FileResponse(
            path=str(pdf_file),
            filename="CV.pdf",
            media_type="application/pdf"
        )
        
    except Exception as e:
        if not isinstance(e, HTTPException):
            raise HTTPException(status_code=500, detail=str(e))
        raise
