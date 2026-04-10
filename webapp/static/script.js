document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('render-form');
    const ymlInput = document.getElementById('yaml-input');
    const generateBtn = document.getElementById('generate-btn');
    const btnText = generateBtn.querySelector('.btn-text');
    const btnIcon = generateBtn.querySelector('.btn-icon');
    const loader = generateBtn.querySelector('.loader');
    const alertBox = document.getElementById('alert-box');

    // Auto-indent functionality for YAML Textarea
    ymlInput.addEventListener('keydown', function(e) {
        if (e.key === 'Tab') {
            e.preventDefault();
            const start = this.selectionStart;
            const end = this.selectionEnd;
            this.value = this.value.substring(0, start) + "  " + this.value.substring(end);
            this.selectionStart = this.selectionEnd = start + 2;
        }
    });

    const setStatus = (status, errorMsg = '') => {
        if (status === 'loading') {
            generateBtn.disabled = true;
            btnText.textContent = "Génération...";
            btnIcon.classList.add('hidden');
            loader.classList.remove('hidden');
            alertBox.classList.add('hidden');
        } else if (status === 'ready') {
            generateBtn.disabled = false;
            btnText.textContent = "Exporter en PDF";
            loader.classList.add('hidden');
            btnIcon.classList.remove('hidden');
        } else if (status === 'error') {
            generateBtn.disabled = false;
            btnText.textContent = "Réessayer";
            loader.classList.add('hidden');
            btnIcon.classList.remove('hidden');
            
            // Show alert box
            alertBox.textContent = errorMsg;
            alertBox.classList.remove('hidden');
            alertBox.classList.add('error');
        }
    };

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const yamlContent = ymlInput.value.trim();
        if (!yamlContent) {
            setStatus('error', "Le code YAML est vide.");
            return;
        }

        setStatus('loading');

        try {
            const formData = new FormData();
            formData.append('yaml_content', yamlContent);

            const response = await fetch('/api/generate', {
                method: 'POST',
                body: formData
            });

            if (!response.ok) {
                let errorData;
                try {
                    errorData = await response.json();
                } catch {
                    errorData = { detail: "Une erreur serveur inattendue est survenue." };
                }
                setStatus('error', errorData.detail || "Erreur lors de la génération.");
                return;
            }

            // Success: trigger download of the PDF blob
            const blob = await response.blob();
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.style.display = 'none';
            a.href = url;
            a.download = 'CV_Genere_RenderCV.pdf';
            document.body.appendChild(a);
            a.click();
            
            window.URL.revokeObjectURL(url);
            document.body.removeChild(a);
            
            setStatus('ready');
            
        } catch (error) {
            console.error("Network / Fetch error:", error);
            setStatus('error', "Erreur de connexion avec le serveur.");
        }
    });
});
