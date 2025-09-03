require("dotenv").config();
const express = require('express');
const multer = require('multer');
const { promises: fs } = require('fs');
const pdf = require('pdf-parse');
const pptxParser = require("pptx-parser");
const { GoogleGenerativeAI } = require('@google/generative-ai');

// --- Setup ---
const app = express();
const port = 3000;

// Configure Google Generative AI
const API_KEY = process.env.GOOGLE_API_KEY;
if (!API_KEY) {
    console.error("GOOGLE_API_KEY environment variable is not set.");
    process.exit(1);
}
const genAI = new GoogleGenerativeAI(API_KEY);
const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash-latest" });

// Configure multer for file uploads
const upload = multer({ dest: 'uploads/' });

app.use(express.json());

// Enable CORS for frontend communication
app.use((req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', 'http://localhost:5173');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    next();
});

// Helper function to extract text from PDF
async function extractTextFromPdf(filePath) {
    try {
        const dataBuffer = await fs.readFile(filePath);
        const data = await pdf(dataBuffer);
        return data.text;
    } catch (error) {
        console.error('Error extracting text from PDF:', error);
        throw new Error('Failed to parse PDF file.');
    }
}

// Helper function to extract text from PPTX
async function extractTextFromPpt(filePath) {
    try {
        const data = await pptxParser.parsePptx(filePath);
        let text = "";
        data.slides.forEach((slide) => {
            slide.texts.forEach((t) => {
                text += t.text + "\n";
            });
        });
        return text;
    } catch (error) {
        console.error('Error extracting text from PPTX:', error);
        throw new Error('Failed to parse PowerPoint file.');
    }
}

// Helper function for AI text generation
async function generateAiContent(prompt, fileText) {
    const fullPrompt = `${prompt}\n\nDocument Content:\n${fileText}`;
    const result = await model.generateContent(fullPrompt);
    const response = await result.response;
    return response.text();
}

// --- API Endpoints ---

// Handles notes generation
app.post('/generate-notes', upload.single('file'), async (req, res) => {
    const file = req.file;
    if (!file) {
        return res.status(400).json({ error: 'No file uploaded.' });
    }

    try {
        let fileText;
        if (file.mimetype === 'application/pdf') {
            fileText = await extractTextFromPdf(file.path);
        } else if (file.mimetype === 'text/plain') {
            fileText = await fs.readFile(file.path, 'utf8');
        } else if (file.mimetype === 'application/vnd.openxmlformats-officedocument.presentationml.presentation') {
            fileText = await extractTextFromPpt(file.path);
        } else {
            return res.status(400).json({ error: 'Unsupported file type.' });
        }

        const prompt = "Create concise and structured study notes from the following text. Use markdown to format the notes with headings, subheadings, and bullet points to make them easy to read and understand.";
        const notes = await generateAiContent(prompt, fileText);
        res.json({ result: notes });
    } catch (error) {
        console.error('Error generating notes:', error);
        res.status(500).json({ error: 'Failed to generate notes. Please try again.' });
    } finally {
        if (file) {
            await fs.unlink(file.path); // Clean up the uploaded file
        }
    }
});

// Handles presentation outline generation
app.post('/generate-presentation', upload.single('file'), async (req, res) => {
    const file = req.file;
    if (!file) {
        return res.status(400).json({ error: 'No file uploaded.' });
    }

    try {
        let fileText;
        if (file.mimetype === 'application/pdf') {
            fileText = await extractTextFromPdf(file.path);
        } else if (file.mimetype === 'text/plain') {
            fileText = await fs.readFile(file.path, 'utf8');
        } else if (file.mimetype === 'application/vnd.openxmlformats-officedocument.presentationml.presentation') {
            fileText = await extractTextFromPpt(file.path);
        } else {
            return res.status(400).json({ error: 'Unsupported file type.' });
        }

        const prompt = `
      Create a presentation outline from the following text. The output must be a valid JSON array of objects.
      Each object in the array must have two keys: "title" (a string for the slide title) and "bullets" (an array of strings for the bullet points on the slide).
      Structure the presentation into key sections with clear titles and concise bullet points. Ensure the JSON is well-formed.
    `;
        const presentationJson = await generateAiContent(prompt, fileText);

        let parsedJson;
        try {
            parsedJson = JSON.parse(presentationJson);
        } catch (err) {
            throw new Error("Invalid JSON returned from AI");
        }

        res.json({ result: parsedJson });
    } catch (error) {
        console.error('Error generating presentation:', error);
        res.status(500).json({ error: 'Failed to generate presentation. The AI response was not in the expected JSON format.' });
    } finally {
        if (file) {
            await fs.unlink(file.path); // Clean up the uploaded file
        }
    }
});

app.listen(port, () => {
    console.log(`Server listening at http://localhost:${port}`);
});
