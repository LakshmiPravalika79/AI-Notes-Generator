require("dotenv").config();
const express = require('express');
const multer = require('multer');
const { promises: fs } = require('fs');
const pdf = require('pdf-parse');
const officeParser = require("officeparser"); // ✅ replaced pptx-parser
const { GoogleGenerativeAI } = require('@google/generative-ai');
const path = require('path');
const yauzl = require('yauzl');
const sharp = require('sharp');
const pdf2pic = require("pdf2pic");
// --- Setup ---
const app = express();
const port = 3000;

// Simple quota tracking (resets when server restarts)
let apiCallsToday = 0;
const DAILY_QUOTA_LIMIT = 45; // Leave some buffer from the 50 limit

// Configure Google Generative AI
const API_KEY = process.env.GOOGLE_API_KEY;
if (!API_KEY) {
    console.error("GOOGLE_API_KEY environment variable is not set.");
    process.exit(1);
}
const genAI = new GoogleGenerativeAI(API_KEY);
// Model for generating plain text/markdown (for notes)
const textModel = genAI.getGenerativeModel({ model: "gemini-1.5-flash-latest" });

// Model for vision (analyzing images)
const visionModel = genAI.getGenerativeModel({ model: "gemini-1.5-flash-latest" });

// Model specifically for generating JSON output (for presentations)
const jsonModel = genAI.getGenerativeModel({
    model: "gemini-1.5-flash-latest",
    generationConfig: {
        responseMimeType: "application/json",
    },
});


// Configure multer for file uploads with original extension
const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        cb(null, 'uploads/'); // The destination folder
    },
    filename: function (req, file, cb) {
        // Create a unique filename with the original extension
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
    }
});

const upload = multer({ storage: storage });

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

// Enhanced helper function to extract comprehensive content from PDF
async function extractComprehensiveContentFromPdf(filePath) {
    try {
        // Extract text content first
        const textContent = await extractTextFromPdf(filePath);
        
        // Convert PDF pages to images for vision analysis
        const convert = pdf2pic.fromPath(filePath, {
            density: 100,           // Output resolution
            saveFilename: "page",
            savePath: "./temp/",    // Temporary directory
            format: "jpg",
            width: 1200,
            height: 1600
        });
        
        let imageContent = "";
        let processedPages = 0;
        const maxPagesToProcess = 8; // Increased from 5 to process more PDF pages when quota allows
        
        try {
            console.log('Converting PDF pages to images for analysis...');
            
            // Convert pages to images (increased limit)
            const results = [];
            for (let i = 1; i <= maxPagesToProcess; i++) {
                try {
                    const result = await convert(i, { responseType: "buffer" });
                    if (result && result.buffer) {
                        results.push({ page: i, buffer: result.buffer });
                    }
                } catch (pageError) {
                    console.log(`Page ${i} not found or error converting - likely reached end of document`);
                    break;
                }
            }
            
            console.log(`Processing ${results.length} PDF pages with vision AI...`);
            
            // Analyze each page image
            for (let i = 0; i < results.length; i++) {
                const { page, buffer } = results[i];
                console.log(`Analyzing PDF page ${page}...`);
                
                try {
                    const imageAnalysis = await analyzeImageWithVision(buffer);
                    
                    // Stop processing if we hit rate limits
                    if (imageAnalysis.includes("rate limits")) {
                        console.log("Rate limit encountered. Stopping PDF page processing.");
                        imageContent += `\n\n--- Remaining pages not processed due to API rate limits ---`;
                        break;
                    }
                    
                    imageContent += `\n\n--- PDF Page ${page} (Visual Analysis) ---\n${imageAnalysis}`;
                    processedPages++;
                    
                    // Add delay between requests to respect rate limits
                    if (i < results.length - 1) {
                        console.log("Waiting 4 seconds to respect rate limits...");
                        await delay(4000);
                    }
                } catch (error) {
                    console.error(`Error processing PDF page ${page}:`, error.message);
                    imageContent += `\n\n--- PDF Page ${page} ---\nError processing page image.`;
                }
            }
            
        } catch (conversionError) {
            console.error('Error converting PDF to images:', conversionError);
            imageContent = "\n\n--- PDF Image Analysis ---\nCould not convert PDF pages to images for visual analysis.";
        }
        
        console.log(`Successfully processed ${processedPages} PDF pages.`);
        
        return {
            textContent: textContent || "",
            imageContent: imageContent || "",
            totalPages: processedPages,
            processedPages: processedPages
        };
    } catch (error) {
        console.error('Error extracting comprehensive content from PDF:', error);
        throw error;
    }
}

// ✅ Helper function to extract text from PPTX (using officeparser)
async function extractTextFromPpt(filePath) {
    try {
        const text = await officeParser.parseOfficeAsync(filePath);
        return text;
    } catch (error) {
        console.error('Error extracting text from PPTX:', error);
        throw new Error('Failed to parse PowerPoint file.');
    }
}

// Helper function to extract images from PPTX
async function extractImagesFromPptx(filePath) {
    return new Promise((resolve, reject) => {
        const images = [];
        
        yauzl.open(filePath, { lazyEntries: true }, (err, zipfile) => {
            if (err) return reject(err);
            
            zipfile.readEntry();
            zipfile.on('entry', (entry) => {
                // Look for image files in the ppt/media folder
                if (entry.fileName.startsWith('ppt/media/') && 
                    /\.(jpg|jpeg|png|gif|bmp)$/i.test(entry.fileName)) {
                    
                    zipfile.openReadStream(entry, (err, readStream) => {
                        if (err) return reject(err);
                        
                        const chunks = [];
                        readStream.on('data', (chunk) => chunks.push(chunk));
                        readStream.on('end', () => {
                            images.push({
                                filename: entry.fileName,
                                data: Buffer.concat(chunks)
                            });
                            zipfile.readEntry();
                        });
                    });
                } else {
                    zipfile.readEntry();
                }
            });
            
            zipfile.on('end', () => resolve(images));
            zipfile.on('error', reject);
        });
    });
}

// Helper function to analyze image with Gemini Vision
async function analyzeImageWithVision(imageBuffer, retryCount = 0) {
    // Check quota before making API call
    if (apiCallsToday >= DAILY_QUOTA_LIMIT) {
        console.log(`Daily quota limit reached (${apiCallsToday}/${DAILY_QUOTA_LIMIT}). Skipping image analysis.`);
        return "Image analysis skipped due to daily quota limit. Consider upgrading API quota for complete image processing.";
    }
    
    try {
        // Convert image to base64
        const base64Image = imageBuffer.toString('base64');
        
        const prompt = "Extract all text content from this image. If there are diagrams, charts, or visual elements, describe them and any text they contain. Provide a comprehensive description of all information visible in the image.";
        
        const imagePart = {
            inlineData: {
                data: base64Image,
                mimeType: "image/jpeg" // Gemini supports jpeg, png, webp
            }
        };
        
        const result = await visionModel.generateContent([prompt, imagePart]);
        const response = await result.response;
        apiCallsToday++; // Increment counter on successful call
        console.log(`API calls today: ${apiCallsToday}/${DAILY_QUOTA_LIMIT}`);
        return response.text();
    } catch (error) {
        if (error.status === 429) {
            console.log(`Rate limit hit for image analysis. Skipping to avoid quota exhaustion.`);
            apiCallsToday = DAILY_QUOTA_LIMIT; // Mark as quota exceeded
            return "Image analysis skipped due to rate limits. Consider upgrading API quota for complete image processing.";
        }
        console.error('Error analyzing image with vision:', error);
        return "Failed to extract text from image.";
    }
}

// Helper function to add delay between API calls
function delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

// Enhanced helper function to extract comprehensive content from PPTX
async function extractComprehensiveContentFromPpt(filePath) {
    try {
        // Extract text content
        const textContent = await extractTextFromPpt(filePath);
        
        // Extract and analyze images
        const images = await extractImagesFromPptx(filePath);
        
        let imageContent = "";
        let processedImages = 0;
        const maxImagesToProcess = 15; // Increased from 10 to process more images when quota allows
        
        if (images.length > 0) {
            console.log(`Found ${images.length} images in PowerPoint.`);
            
            if (images.length > maxImagesToProcess) {
                console.log(`Processing first ${maxImagesToProcess} images (quota management).`);
            }
            
            // Process images with rate limiting
            const imagesToProcess = images.slice(0, maxImagesToProcess);
            
            for (let i = 0; i < imagesToProcess.length; i++) {
                const image = imagesToProcess[i];
                console.log(`Analyzing image ${i + 1}/${imagesToProcess.length}: ${image.filename}`);
                
                try {
                    // Convert to JPEG if needed for better compatibility
                    const processedImage = await sharp(image.data)
                        .jpeg({ quality: 90 })
                        .toBuffer();
                    
                    const imageAnalysis = await analyzeImageWithVision(processedImage);
                    
                    // Stop processing if we hit rate limits
                    if (imageAnalysis.includes("rate limits")) {
                        console.log("Rate limit encountered. Stopping image processing.");
                        imageContent += `\n\n--- Remaining ${images.length - i} images not processed due to API rate limits ---`;
                        break;
                    }
                    
                    imageContent += `\n\n--- Image ${i + 1} (${image.filename}) ---\n${imageAnalysis}`;
                    processedImages++;
                    
                    // Add delay between requests to respect rate limits (4 seconds = 15 requests per minute max)
                    if (i < imagesToProcess.length - 1) {
                        console.log("Waiting 4 seconds to respect rate limits...");
                        await delay(4000);
                    }
                } catch (error) {
                    console.error(`Error processing image ${image.filename}:`, error.message);
                    imageContent += `\n\n--- Image ${i + 1} (${image.filename}) ---\nError processing image.`;
                }
            }
        }
        
        console.log(`Successfully processed ${processedImages} out of ${images.length} images.`);
        
        return {
            textContent: textContent || "",
            imageContent: imageContent || "",
            totalImages: images.length,
            processedImages: processedImages
        };
    } catch (error) {
        console.error('Error extracting comprehensive content from PPTX:', error);
        throw error;
    }
}

// Helper function for AI text generation
async function generateAiContent(prompt, fileText, modelToUse) { // <-- Add modelToUse parameter
    const fullPrompt = `${prompt}\n\nDocument Content:\n${fileText}`;
    
    // Check quota before making API call
    if (apiCallsToday >= DAILY_QUOTA_LIMIT) {
        console.log(`Daily quota limit reached (${apiCallsToday}/${DAILY_QUOTA_LIMIT}). Using fallback.`);
        return generateFallbackNotes(fileText);
    }
    
    try {
        const result = await modelToUse.generateContent(fullPrompt); // <-- Use the passed model
        const response = await result.response;
        apiCallsToday++; // Increment counter on successful call
        console.log(`API calls today: ${apiCallsToday}/${DAILY_QUOTA_LIMIT}`);
        return response.text();
    } catch (error) {
        if (error.status === 429) {
            console.log('API quota exceeded. Providing fallback response.');
            apiCallsToday = DAILY_QUOTA_LIMIT; // Mark as quota exceeded
            return generateFallbackNotes(fileText);
        }
        throw error;
    }
}

// Fallback function to generate basic notes when API quota is exceeded
function generateFallbackNotes(content) {
    if (!content || content.trim().length === 0) {
        return "# Notes\n\nNo content available to generate notes from.";
    }
    
    const lines = content.split('\n').filter(line => line.trim().length > 0);
    let notes = "# Generated Notes\n\n";
    notes += "**Note: Generated using fallback method due to API quota limits. For better AI-generated notes, please try again later or upgrade your API plan.**\n\n";
    
    // Basic text processing to create structured notes
    notes += "## Content Summary\n\n";
    
    // Extract key points (sentences that seem important)
    const keyPoints = lines.filter(line => {
        const trimmed = line.trim();
        return trimmed.length > 20 && 
               (trimmed.includes(':') || 
                trimmed.includes('•') || 
                trimmed.includes('-') ||
                /^[A-Z]/.test(trimmed));
    });
    
    if (keyPoints.length > 0) {
        notes += "### Key Points:\n\n";
        // Include ALL key points, not just first 10
        keyPoints.forEach((point, index) => {
            notes += `${index + 1}. ${point.trim()}\n`;
        });
        notes += "\n";
    }
    
    // Add content sections
    if (content.includes("=== CONTENT FROM IMAGES ===")) {
        notes += "## Visual Content Analysis\n\n";
        notes += "This document contains visual elements that were analyzed. ";
        notes += "The extracted information is included in the content below.\n\n";
    }
    
    if (content.includes("=== CONTENT FROM PDF PAGE IMAGES ===")) {
        notes += "## PDF Page Analysis\n\n";
        notes += "This PDF was analyzed page by page to extract visual content. ";
        notes += "The extracted information is included in the content below.\n\n";
    }
    
    // Always include the full content - no truncation
    notes += "## Complete Content\n\n";
    
    // Split content into logical sections if it contains image analysis
    if (content.includes("=== CONTENT FROM IMAGES ===") || content.includes("=== CONTENT FROM PDF PAGE IMAGES ===")) {
        const sections = content.split(/=== CONTENT FROM .* ===/);
        
        if (sections[0] && sections[0].trim()) {
            notes += "### Extracted Text Content:\n\n";
            notes += "```\n";
            notes += sections[0].trim();
            notes += "\n```\n\n";
        }
        
        if (sections[1] && sections[1].trim()) {
            notes += "### Visual Content Analysis:\n\n";
            notes += "```\n";
            notes += sections[1].trim();
            notes += "\n```\n\n";
        }
    } else {
        // For simple content, include everything
        notes += "```\n";
        notes += content;
        notes += "\n```\n";
    }
    
    return notes;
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
            console.log('Processing PDF file with enhanced extraction...');
            const comprehensiveContent = await extractComprehensiveContentFromPdf(file.path);
            
            // Combine text and image content
            fileText = comprehensiveContent.textContent;
            if (comprehensiveContent.imageContent) {
                fileText += "\n\n=== CONTENT FROM PDF PAGE IMAGES ===\n" + comprehensiveContent.imageContent;
            }
            
            console.log(`Extracted content from ${comprehensiveContent.processedPages} PDF pages`);
            console.log(`Total content length: ${fileText.length} characters`);
            
            // If no content was extracted, provide a helpful message
            if (!fileText.trim()) {
                fileText = "No extractable text content found. The PDF may contain only images or require manual text extraction.";
            }
        } else if (file.mimetype === 'text/plain') {
            fileText = await fs.readFile(file.path, 'utf8');
        } else if (file.mimetype === 'application/vnd.openxmlformats-officedocument.presentationml.presentation') {
            console.log('Processing PowerPoint file with enhanced extraction...');
            const comprehensiveContent = await extractComprehensiveContentFromPpt(file.path);
            
            // Combine text and image content
            fileText = comprehensiveContent.textContent;
            if (comprehensiveContent.imageContent) {
                fileText += "\n\n=== CONTENT FROM IMAGES ===\n" + comprehensiveContent.imageContent;
            }
            
            console.log(`Extracted content from ${comprehensiveContent.processedImages}/${comprehensiveContent.totalImages} images`);
            console.log(`Total content length: ${fileText.length} characters`);
            
            // If no content was extracted, provide a helpful message
            if (!fileText.trim()) {
                fileText = "No extractable text content found. The PowerPoint may contain only images or require manual text extraction.";
            }
        } else {
            return res.status(400).json({ error: 'Unsupported file type.' });
        }

        const prompt = `Create comprehensive and detailed study notes from the following content. The content may include both text and descriptions of images/diagrams from a PowerPoint presentation or PDF. 

Instructions:
- Create complete, thorough notes that include ALL important information
- Use clear headings and subheadings with markdown formatting
- Include all important concepts, details, and explanations
- If there are diagrams, charts, or visual elements described, explain them comprehensively
- Use bullet points, numbered lists, and proper markdown structure
- Make the notes detailed enough to study from without the original document
- Do not summarize or truncate important information - include everything relevant
- Organize information logically with proper hierarchical structure
- Include any formulas, processes, definitions, or step-by-step explanations mentioned
- Ensure the notes are comprehensive and complete

Please generate detailed, complete study notes that capture ALL the essential information:`;
       
        // Use the textModel
        const notes = await generateAiContent(prompt, fileText, textModel); 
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
            console.log('Processing PDF file with enhanced extraction for presentation...');
            const comprehensiveContent = await extractComprehensiveContentFromPdf(file.path);
            
            // Combine text and image content
            fileText = comprehensiveContent.textContent;
            if (comprehensiveContent.imageContent) {
                fileText += "\n\n=== CONTENT FROM PDF PAGE IMAGES ===\n" + comprehensiveContent.imageContent;
            }
            
            // If no content was extracted, provide a helpful message
            if (!fileText.trim()) {
                fileText = "No extractable text content found. The PDF may contain only images or require manual text extraction.";
            }
        } else if (file.mimetype === 'text/plain') {
            fileText = await fs.readFile(file.path, 'utf8');
        } else if (file.mimetype === 'application/vnd.openxmlformats-officedocument.presentationml.presentation') {
            console.log('Processing PowerPoint file with enhanced extraction for presentation...');
            const comprehensiveContent = await extractComprehensiveContentFromPpt(file.path);
            
            // Combine text and image content
            fileText = comprehensiveContent.textContent;
            if (comprehensiveContent.imageContent) {
                fileText += "\n\n=== CONTENT FROM IMAGES ===\n" + comprehensiveContent.imageContent;
            }
            
            // If no content was extracted, provide a helpful message
            if (!fileText.trim()) {
                fileText = "No extractable text content found. The PowerPoint may contain only images or require manual text extraction.";
            }
        } else {
            return res.status(400).json({ error: 'Unsupported file type.' });
        }

        const prompt = `
  Create a presentation outline from the following text. 
  The output MUST be a valid JSON array of objects.
  Each object in the array MUST have two keys: "title" (a string for the slide title) and "bullets" (an array of strings for the bullet points on the slide).
  Do NOT include any explanatory text, comments, or markdown code fences.
  The entire response must be ONLY the JSON content, starting with '[' and ending with ']'.
`;
        // ✅ CORRECTED: Pass the jsonModel to the helper function
        const presentationJson = await generateAiContent(prompt, fileText, jsonModel);

        let parsedJson;
        try {
            // With jsonModel, the response should be clean JSON, so we can parse directly.
            parsedJson = JSON.parse(presentationJson);
        } catch (err) {
            console.error("Failed to parse AI response as JSON. Raw response:", presentationJson);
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
