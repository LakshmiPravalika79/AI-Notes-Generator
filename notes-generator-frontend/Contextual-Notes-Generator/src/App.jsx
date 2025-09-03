import React, { useState } from 'react';
import Markdown from 'react-markdown';
import rehypeRaw from 'rehype-raw';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { vscDarkPlus } from 'react-syntax-highlighter/dist/esm/styles/prism';

const App = () => {
  const [selectedFile, setSelectedFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState('');
  const [fileName, setFileName] = useState('');
  const [isNotes, setIsNotes] = useState(false);
  const [dragActive, setDragActive] = useState(false);

  const handleFileChange = (event) => {
    const file = event.target.files[0];
    if (file) {
      setSelectedFile(file);
      setFileName(file.name);
      setResult('');
    }
  };

  const handleDrag = function (e) {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = function (e) {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      setSelectedFile(file);
      setFileName(file.name);
      setResult('');
    }
  };

  const sendFile = async (endpoint) => {
    if (!selectedFile) {
      setResult('Please select a file first.');
      return;
    }

    setLoading(true);
    setResult('');

    const formData = new FormData();
    formData.append('file', selectedFile);

    try {
      const API_BASE_URL = 'http://localhost:3000';
      const response = await fetch(`${API_BASE_URL}/${endpoint}`, {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Something went wrong.');
      }

      const data = await response.json();
      setResult(data.result);
    } catch (error) {
      console.error('Fetch error:', error);
      setResult(`Error: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleGenerateNotes = () => {
    setIsNotes(true);
    sendFile('generate-notes');
  };

  const handleGeneratePresentation = () => {
    setIsNotes(false);
    sendFile('generate-presentation');
  };

  const renderResult = () => {
    if (loading) {
      return (
        <div className="flex flex-col items-center justify-center p-8 text-center text-gray-400">
          <div className="w-16 h-16 border-4 border-t-4 border-t-blue-500 border-gray-700 rounded-full animate-spin"></div>
          <p className="mt-4 text-xl font-light">Processing insights...</p>
        </div>
      );
    }

    if (!result) {
      return (
        <div className="text-center text-gray-500 p-8">
          <h3 className="text-2xl font-bold mb-2 text-gray-300">Start your transformation.</h3>
          <p className="text-lg font-light">Upload a document to generate structured notes or a compelling presentation.</p>
        </div>
      );
    }

    if (typeof result === 'string' && result.startsWith('Error:')) {
      return <div className="text-red-500 font-bold text-center text-lg p-4">{result.replace('Error: ', '')}</div>;
    }

    if (!isNotes && Array.isArray(result)) {
      return (
        <div className="space-y-8 p-6">
          {result.map((slide, index) => (
            <div key={index} className="bg-gray-800 p-8 rounded-xl shadow-lg border border-gray-700 transition-transform duration-300 transform hover:scale-[1.02] hover:shadow-2xl">
              <h2 className="text-2xl font-bold mb-4 text-white">{slide.title}</h2>
              <ul className="list-disc pl-6 space-y-2 text-gray-300">
                {Array.isArray(slide.bullets) && slide.bullets.map((bullet, bulletIndex) => (
                  <li key={bulletIndex} className="text-base leading-relaxed">{bullet}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      );
    }

    return (
      <div className="prose prose-invert max-w-none text-gray-200">
        <Markdown rehypePlugins={[rehypeRaw]} components={{
          code({ node, inline, className, children, ...props }) {
            const match = /language-(\w+)/.exec(className || '');
            return !inline && match ? (
              <SyntaxHighlighter
                style={vscDarkPlus}
                language={match[1]}
                PreTag="div"
                {...props}
              >
                {String(children).replace(/\n$/, '')}
              </SyntaxHighlighter>
            ) : (
              <code className={className} {...props}>
                {children}
              </code>
            );
          },
        }}>
          {result}
        </Markdown>
      </div>
    );
  };

  return (
    <div className="min-h-screen p-6 sm:p-8 bg-gradient-to-br from-gray-950 to-gray-800 text-gray-100 font-sans flex flex-col items-center justify-center relative overflow-hidden">
      {/* Subtle Background Pattern */}
      <div className="absolute inset-0 z-0 opacity-5">
        <svg className="h-full w-full" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <pattern id="grid" width="32" height="32" patternUnits="userSpaceOnUse">
              <path d="M0 0H32V32H0V0ZM16 0H16V32M0 16H32V16" fill="none" stroke="currentColor" strokeOpacity="0.1" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#grid)" />
        </svg>
      </div>

      <div className="w-full max-w-4xl p-6 sm:p-12 bg-gray-900/90 backdrop-blur-md rounded-3xl shadow-2xl space-y-8 relative z-10 border border-gray-700">
        <header className="text-center mb-8">
          <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight text-white leading-tight">
            AI Document <span className="text-blue-400">Transformer</span>
          </h1>
          <p className="mt-3 text-lg text-gray-400 max-w-prose mx-auto font-light">
            Leverage intelligent algorithms to effortlessly convert your documents into structured notes and dynamic presentations.
          </p>
        </header>

        <main className="space-y-8">
          <label
            htmlFor="file-upload"
            className={`w-full p-8 text-center cursor-pointer border-4 border-dashed rounded-2xl transition-all duration-300 ease-in-out
              ${dragActive ? 'border-blue-500 bg-blue-900/10 scale-[1.01]' : 'border-gray-700 hover:border-blue-600 hover:bg-gray-800'}`}
            onDragEnter={handleDrag}
            onDragLeave={handleDrag}
            onDragOver={handleDrag}
            onDrop={handleDrop}
          >
            <input id="file-upload" type="file" className="hidden" onChange={handleFileChange} accept=".pdf, .txt, .ppt, .pptx" />
            <div className="flex flex-col items-center justify-center space-y-4">
              <svg className="w-12 h-12 text-gray-300 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"></path>
              </svg>
              {fileName ? (
                <p className="text-lg font-medium text-white animate-fade-in">{`Selected: ${fileName}`}</p>
              ) : (
                <>
                  <p className="text-gray-400 text-lg"><span className="font-bold text-blue-300">Drag & Drop</span> your file here or <span className="font-bold text-blue-300">Click to Browse</span></p>
                  <p className="text-sm text-gray-500 mt-1">PDF, TXT, PPT, or PPTX files (max 10MB)</p>
                </>
              )}
            </div>
          </label>

          <div className="flex flex-col sm:flex-row justify-center items-center space-y-4 sm:space-y-0 sm:space-x-4">
            <button
              onClick={handleGenerateNotes}
              className="w-full sm:w-auto px-8 py-3 rounded-full font-bold text-lg text-white bg-blue-600 hover:bg-blue-700 transition duration-300 transform hover:-translate-y-0.5 hover:shadow-lg disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center space-x-2"
              disabled={loading || !selectedFile}
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4"></path></svg>
              <span>Generate Notes</span>
            </button>
            <button
              onClick={handleGeneratePresentation}
              className="w-full sm:w-auto px-8 py-3 rounded-full font-bold text-lg text-white bg-purple-600 hover:bg-purple-700 transition duration-300 transform hover:-translate-y-0.5 hover:shadow-lg disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center space-x-2"
              disabled={loading || !selectedFile}
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9.75 17L9 20l-1 1h8l-1-1-1.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"></path></svg>
              <span>Generate Presentation</span>
            </button>
          </div>
        </main>

        <hr className="border-gray-800 my-8" />

        <div className="bg-gray-800 p-8 rounded-xl shadow-inner-lg min-h-[400px] max-h-[80vh] overflow-y-auto border border-gray-700">
          {renderResult()}
        </div>
      </div>
    </div>
  );
};

export default App;