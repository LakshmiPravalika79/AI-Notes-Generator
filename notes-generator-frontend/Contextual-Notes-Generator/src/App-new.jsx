import React, { useState, useEffect } from 'react';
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
  const [progress, setProgress] = useState(0);
  const [processingStep, setProcessingStep] = useState('');
  const [showResult, setShowResult] = useState(false);
  const [fileType, setFileType] = useState('');
  const [fileSize, setFileSize] = useState('');
  const [mousePosition, setMousePosition] = useState({ x: 0, y: 0 });

  // Mouse tracking for interactive effects
  useEffect(() => {
    const handleMouseMove = (e) => {
      setMousePosition({ x: e.clientX, y: e.clientY });
    };
    window.addEventListener('mousemove', handleMouseMove);
    return () => window.removeEventListener('mousemove', handleMouseMove);
  }, []);

  // Progress simulation for better UX
  useEffect(() => {
    if (loading) {
      setProgress(0);
      setShowResult(false);
      const steps = [
        { step: '🚀 Uploading file...', duration: 1000 },
        { step: '📖 Extracting content...', duration: 2000 },
        { step: '🖼️ Processing images...', duration: 3000 },
        { step: '🤖 Analyzing with AI...', duration: 2000 },
        { step: '✨ Generating output...', duration: 1000 }
      ];

      let currentStep = 0;
      let currentProgress = 0;

      const progressInterval = setInterval(() => {
        if (currentStep < steps.length) {
          setProcessingStep(steps[currentStep].step);
          const increment = 100 / steps.length;
          currentProgress = Math.min(currentProgress + increment / 10, (currentStep + 1) * increment);
          setProgress(currentProgress);

          if (currentProgress >= (currentStep + 1) * increment) {
            currentStep++;
          }
        } else {
          clearInterval(progressInterval);
        }
      }, 100);

      return () => clearInterval(progressInterval);
    }
  }, [loading]);

  const handleFileChange = (event) => {
    const file = event.target.files[0];
    if (file) {
      setSelectedFile(file);
      setFileName(file.name);
      setResult('');
      setShowResult(false);
      
      // Get file info
      const extension = file.name.split('.').pop().toUpperCase();
      const size = (file.size / 1024 / 1024).toFixed(2);
      setFileType(extension);
      setFileSize(`${size} MB`);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      setSelectedFile(file);
      setFileName(file.name);
      setResult('');
      setShowResult(false);
      
      // Get file info
      const extension = file.name.split('.').pop().toUpperCase();
      const size = (file.size / 1024 / 1024).toFixed(2);
      setFileType(extension);
      setFileSize(`${size} MB`);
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

  const sendFile = async (endpoint) => {
    if (!selectedFile) {
      setResult('Please select a file first.');
      return;
    }

    setLoading(true);
    setResult('');
    setProgress(0);
    setProcessingStep('Initializing...');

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
      setProgress(100);
      setProcessingStep('Complete!');
      
      // Show result with animation delay
      setTimeout(() => {
        setShowResult(true);
      }, 500);
      
    } catch (error) {
      console.error('Fetch error:', error);
      setResult(`Error: ${error.message}`);
      setProcessingStep('Error occurred');
      setTimeout(() => {
        setShowResult(true);
      }, 500);
    } finally {
      setTimeout(() => {
        setLoading(false);
      }, 1000);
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
        <div className="flex items-center justify-center py-12">
          <div className="text-center space-y-4">
            <div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto"></div>
            <p className="text-gray-400">Processing your document...</p>
          </div>
        </div>
      );
    }

    if (!result) {
      return (
        <div className="flex items-center justify-center py-12">
          <div className="text-center space-y-4">
            <div className="w-16 h-16 glass rounded-full flex items-center justify-center mx-auto">
              <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path>
              </svg>
            </div>
            <div>
              <p className="text-lg font-semibold text-white mb-2">Ready to transform your document</p>
              <p className="text-sm text-gray-400">Upload a file and click generate to get started</p>
            </div>
          </div>
        </div>
      );
    }

    if (typeof result === 'string' && result.startsWith('Error:')) {
      return (
        <div className="glass border border-red-400/30 rounded-2xl p-6 text-center">
          <div className="flex items-center justify-center space-x-3 text-red-400">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.732-.833-2.502 0L4.232 15.5c-.77.833.192 2.5 1.732 2.5z"></path>
            </svg>
            <span className="font-semibold text-lg">{result.replace('Error: ', '')}</span>
          </div>
        </div>
      );
    }

    if (!isNotes && Array.isArray(result)) {
      return (
        <div className="space-y-6">
          <div className="text-center mb-8">
            <h3 className="text-2xl font-bold text-white mb-2">🎯 Presentation Outline</h3>
            <p className="text-gray-400">{result.length} professional slides generated</p>
          </div>
          {result.map((slide, index) => (
            <div key={index} className="glass rounded-2xl p-8 hover:bg-white/20 transition-all duration-300 card-hover">
              <div className="flex items-start space-x-6">
                <div className="flex-shrink-0 w-12 h-12 btn-gradient rounded-xl flex items-center justify-center text-white font-bold text-lg shadow-lg">
                  {index + 1}
                </div>
                <div className="flex-1">
                  <h3 className="text-xl font-bold text-white mb-4 leading-tight">{slide.title}</h3>
                  <ul className="space-y-3">
                    {Array.isArray(slide.bullets) && slide.bullets.map((bullet, bulletIndex) => (
                      <li key={bulletIndex} className="flex items-start space-x-3 text-gray-200">
                        <div className="w-2 h-2 bg-gradient-to-r from-purple-400 to-pink-400 rounded-full mt-2 flex-shrink-0"></div>
                        <span className="leading-relaxed">{bullet}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          ))}
        </div>
      );
    }

    return (
      <div className="max-h-96 overflow-y-auto pr-4 custom-scrollbar">
        <div className="prose prose-invert prose-lg max-w-none text-gray-200">
          <Markdown 
            rehypePlugins={[rehypeRaw]} 
            components={{
              code({ node, inline, className, children, ...props }) {
                const match = /language-(\w+)/.exec(className || '');
                return !inline && match ? (
                  <SyntaxHighlighter
                    style={vscDarkPlus}
                    language={match[1]}
                    PreTag="div"
                    className="rounded-xl !bg-black/40 !backdrop-blur-md"
                    {...props}
                  >
                    {String(children).replace(/\n$/, '')}
                  </SyntaxHighlighter>
                ) : (
                  <code className="bg-purple-500/20 text-purple-300 px-2 py-1 rounded-lg text-sm border border-purple-500/30" {...props}>
                    {children}
                  </code>
                );
              },
              blockquote: ({ children }) => (
                <blockquote className="border-l-4 border-purple-400 pl-6 italic text-gray-300 my-6 glass rounded-r-xl p-4">
                  {children}
                </blockquote>
              ),
            }}
          >
            {result}
          </Markdown>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen text-white font-['Inter'] relative overflow-hidden">
      {/* Dynamic Background */}
      <div className="absolute inset-0 bg-gradient-to-br from-purple-900 via-blue-900 to-indigo-900"></div>
      
      {/* Interactive Mouse Effect */}
      <div 
        className="absolute inset-0 opacity-30 pointer-events-none"
        style={{
          background: `radial-gradient(600px circle at ${mousePosition.x}px ${mousePosition.y}px, rgba(139, 92, 246, 0.4), transparent 40%)`
        }}
      />
      
      {/* Floating Elements */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -right-40 w-96 h-96 bg-purple-400 rounded-full mix-blend-multiply filter blur-3xl opacity-20 animate-float"></div>
        <div className="absolute -bottom-40 -left-40 w-96 h-96 bg-blue-400 rounded-full mix-blend-multiply filter blur-3xl opacity-20 animate-float-delayed"></div>
        <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-80 h-80 bg-indigo-400 rounded-full mix-blend-multiply filter blur-3xl opacity-15 animate-pulse-slow"></div>
      </div>

      {/* Grid Pattern */}
      <div className="absolute inset-0 opacity-5">
        <div className="h-full w-full bg-[linear-gradient(rgba(255,255,255,.1)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.1)_1px,transparent_1px)] bg-[size:50px_50px] animate-grid-move"></div>
      </div>

      <div className="relative z-10 min-h-screen flex flex-col">
        {/* Header */}
        <header className="text-center py-16 px-6">
          <div className="mb-12">
            <h1 className="text-6xl md:text-8xl font-black mb-6 animate-gradient-x bg-gradient-to-r from-purple-400 via-pink-400 to-indigo-400 bg-clip-text text-transparent">
              AI Document Transformer
            </h1>
            <div className="w-32 h-1 bg-gradient-to-r from-purple-400 to-pink-400 mx-auto rounded-full mb-8 animate-pulse"></div>
            <p className="text-2xl text-gray-300 max-w-4xl mx-auto leading-relaxed font-light">
              Transform any document into{' '}
              <span className="font-semibold text-purple-300">structured notes</span>{' '}
              or{' '}
              <span className="font-semibold text-blue-300">dynamic presentations</span>{' '}
              using cutting-edge AI
            </p>
          </div>
        </header>

        {/* Main Content Grid */}
        <main className="flex-1 px-6 pb-16">
          <div className="max-w-7xl mx-auto">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mb-12">
              
              {/* Upload Card */}
              <div className="lg:col-span-1">
                <div className="glass rounded-3xl p-8 card-hover h-full">
                  <div className="text-center mb-6">
                    <div className="w-16 h-16 btn-gradient rounded-2xl flex items-center justify-center mx-auto mb-4 animate-float">
                      <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"></path>
                      </svg>
                    </div>
                    <h2 className="text-2xl font-bold text-white mb-2">Upload Document</h2>
                    <p className="text-gray-400 text-sm">PDF, TXT, PPT, PPTX, DOC, DOCX</p>
                    <p className="text-gray-500 text-xs mt-1">Max size: 10MB</p>
                  </div>

                  <label
                    htmlFor="file-upload"
                    className={`upload-zone ${dragActive ? 'drag-active' : ''} ${selectedFile ? 'border-green-400 bg-green-400/10' : ''} 
                      block w-full p-8 text-center cursor-pointer rounded-2xl transition-all duration-300`}
                    onDragEnter={handleDrag}
                    onDragLeave={handleDrag}
                    onDragOver={handleDrag}
                    onDrop={handleDrop}
                  >
                    <input 
                      id="file-upload" 
                      type="file" 
                      className="hidden" 
                      onChange={handleFileChange} 
                      accept=".pdf,.txt,.ppt,.pptx,.doc,.docx" 
                    />
                    
                    {selectedFile ? (
                      <div className="space-y-4">
                        <div className="w-12 h-12 bg-green-500/20 rounded-xl flex items-center justify-center mx-auto">
                          <svg className="w-6 h-6 text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"></path>
                          </svg>
                        </div>
                        <div>
                          <p className="font-semibold text-white text-lg">{fileName}</p>
                          <div className="flex justify-center space-x-3 mt-2">
                            <span className="px-3 py-1 bg-blue-500/20 text-blue-300 rounded-full text-sm border border-blue-500/30">{fileType}</span>
                            <span className="px-3 py-1 bg-purple-500/20 text-purple-300 rounded-full text-sm border border-purple-500/30">{fileSize}</span>
                          </div>
                        </div>
                        <p className="text-gray-400 text-sm">Click to change file</p>
                      </div>
                    ) : (
                      <div className="space-y-4">
                        <div className="w-12 h-12 bg-purple-500/20 rounded-xl flex items-center justify-center mx-auto">
                          <svg className="w-6 h-6 text-purple-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6v6m0 0v6m0-6h6m-6 0H6"></path>
                          </svg>
                        </div>
                        <div>
                          <p className="font-semibold text-white">Drop your file here</p>
                          <p className="text-gray-400 text-sm">or click to browse</p>
                        </div>
                      </div>
                    )}
                  </label>
                </div>
              </div>

              {/* Smart Notes Generator Card */}
              <div className="lg:col-span-1">
                <div className="glass rounded-3xl p-8 card-hover h-full relative overflow-hidden">
                  <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-br from-orange-400 to-red-500 rounded-full filter blur-3xl opacity-20 animate-pulse"></div>
                  
                  <div className="relative">
                    <div className="flex items-center mb-6">
                      <div className="w-12 h-12 bg-gradient-to-r from-orange-500 to-red-500 rounded-xl flex items-center justify-center mr-4">
                        <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4"></path>
                        </svg>
                      </div>
                      <h2 className="text-xl font-bold text-white">Smart Notes Generator</h2>
                    </div>
                    
                    <p className="text-gray-300 mb-6 leading-relaxed">
                      Transform documents into concise, organized notes with key points highlighted.
                    </p>
                    
                    <div className="space-y-3 mb-8">
                      <div className="flex items-center space-x-3">
                        <div className="w-2 h-2 bg-green-400 rounded-full"></div>
                        <span className="text-sm text-gray-300">Automatic summarization</span>
                      </div>
                      <div className="flex items-center space-x-3">
                        <div className="w-2 h-2 bg-green-400 rounded-full"></div>
                        <span className="text-sm text-gray-300">Key concept extraction</span>
                      </div>
                      <div className="flex items-center space-x-3">
                        <div className="w-2 h-2 bg-green-400 rounded-full"></div>
                        <span className="text-sm text-gray-300">Custom organization</span>
                      </div>
                    </div>
                    
                    <button
                      onClick={handleGenerateNotes}
                      disabled={loading || !selectedFile}
                      className="w-full btn-gradient text-white font-semibold py-4 px-6 rounded-xl disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-300 hover:shadow-lg"
                    >
                      {loading && isNotes ? 'Generating...' : 'Generate Notes'}
                    </button>
                  </div>
                </div>
              </div>

              {/* Presentation Creator Card */}
              <div className="lg:col-span-1">
                <div className="glass rounded-3xl p-8 card-hover h-full relative overflow-hidden">
                  <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-br from-purple-400 to-pink-500 rounded-full filter blur-3xl opacity-20 animate-pulse animation-delay-1000"></div>
                  
                  <div className="relative">
                    <div className="flex items-center mb-6">
                      <div className="w-12 h-12 bg-gradient-to-r from-purple-500 to-pink-500 rounded-xl flex items-center justify-center mr-4">
                        <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9.75 17L9 20l-1 1h8l-1-1-1.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"></path>
                        </svg>
                      </div>
                      <h2 className="text-xl font-bold text-white">Presentation Creator</h2>
                    </div>
                    
                    <p className="text-gray-300 mb-6 leading-relaxed">
                      Instantly convert any document into professional slide presentations.
                    </p>
                    
                    <div className="space-y-3 mb-8">
                      <div className="flex items-center space-x-3">
                        <div className="w-2 h-2 bg-green-400 rounded-full"></div>
                        <span className="text-sm text-gray-300">Beautiful templates</span>
                      </div>
                      <div className="flex items-center space-x-3">
                        <div className="w-2 h-2 bg-green-400 rounded-full"></div>
                        <span className="text-sm text-gray-300">Auto-generated visuals</span>
                      </div>
                      <div className="flex items-center space-x-3">
                        <div className="w-2 h-2 bg-green-400 rounded-full"></div>
                        <span className="text-sm text-gray-300">Export ready formats</span>
                      </div>
                    </div>
                    
                    <button
                      onClick={handleGeneratePresentation}
                      disabled={loading || !selectedFile}
                      className="w-full btn-gradient text-white font-semibold py-4 px-6 rounded-xl disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-300 hover:shadow-lg"
                    >
                      {loading && !isNotes ? 'Creating...' : 'Create Presentation'}
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Loading State */}
            {loading && (
              <div className="glass rounded-3xl p-12 mb-8 text-center animate-fade-in">
                <div className="space-y-8">
                  <div className="relative">
                    <div className="w-20 h-20 border-4 border-purple-500/30 rounded-full animate-spin mx-auto"></div>
                    <div className="absolute top-0 left-0 w-20 h-20 border-4 border-transparent border-t-purple-500 rounded-full animate-spin mx-auto"></div>
                    <div className="absolute top-2 left-2 w-16 h-16 bg-purple-500/20 rounded-full flex items-center justify-center mx-auto">
                      <svg className="w-5 h-5 text-purple-400 animate-pulse" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 10V3L4 14h7v7l9-11h-7z"></path>
                      </svg>
                    </div>
                  </div>
                  
                  <div className="space-y-4">
                    <h3 className="text-2xl font-bold text-white">{processingStep}</h3>
                    <div className="w-full bg-gray-700/50 rounded-full h-4 overflow-hidden">
                      <div 
                        className="h-full progress-gradient rounded-full transition-all duration-500 ease-out"
                        style={{ width: `${progress}%` }}
                      ></div>
                    </div>
                    <p className="text-lg text-gray-300">{Math.round(progress)}% Complete</p>
                  </div>
                </div>
              </div>
            )}

            {/* Results */}
            {result && showResult && (
              <div className={`glass rounded-3xl p-8 transition-all duration-700 transform ${showResult ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'}`}>
                <div className="flex items-center justify-between mb-8">
                  <h2 className="text-3xl font-bold text-white flex items-center space-x-4">
                    <div className="w-10 h-10 bg-green-500/20 rounded-xl flex items-center justify-center">
                      <svg className="w-6 h-6 text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"></path>
                      </svg>
                    </div>
                    <span>{isNotes ? '📝 Generated Notes' : '🎯 Generated Presentation'}</span>
                  </h2>
                  
                  <button 
                    onClick={() => navigator.clipboard.writeText(typeof result === 'string' ? result : JSON.stringify(result, null, 2))}
                    className="px-6 py-3 glass hover:bg-white/20 text-blue-300 rounded-xl transition-all duration-200 flex items-center space-x-2 font-medium"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 5H6a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2v-1M8 5a2 2 0 002 2h2a2 2 0 002-2M8 5a2 2 0 012-2h2a2 2 0 012 2m0 0h2a2 2 0 012 2v3m2 4H10m0 0l3-3m-3 3l3 3"></path>
                    </svg>
                    <span>Copy</span>
                  </button>
                </div>
                
                <div className="max-h-[60vh] overflow-y-auto custom-scrollbar">
                  {renderResult()}
                </div>
              </div>
            )}

            {/* Call to Action */}
            {!loading && !result && (
              <div className="text-center mt-16">
                <div className="glass rounded-3xl p-12 max-w-2xl mx-auto">
                  <h3 className="text-3xl font-bold text-white mb-4">Ready to transform your documents?</h3>
                  <p className="text-xl text-gray-300 mb-8">Upload a file to get started or try our demo document.</p>
                  <div className="flex flex-col sm:flex-row gap-4 justify-center">
                    <button 
                      onClick={() => document.getElementById('file-upload').click()}
                      className="btn-gradient text-white font-semibold py-4 px-8 rounded-xl hover:shadow-lg transition-all duration-300"
                    >
                      📁 Upload File
                    </button>
                    <button className="glass hover:bg-white/20 text-white font-semibold py-4 px-8 rounded-xl transition-all duration-300">
                      🎯 Try Demo
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
};

export default App;
