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

  // Progress simulation for better UX
  useEffect(() => {
    if (loading) {
      setProgress(0);
      setShowResult(false);
      const steps = [
        { step: 'Uploading file...', duration: 1000 },
        { step: 'Extracting content...', duration: 2000 },
        { step: 'Processing images...', duration: 3000 },
        { step: 'Analyzing with AI...', duration: 2000 },
        { step: 'Generating output...', duration: 1000 }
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
      setFileType(file.type || file.name.split('.').pop().toUpperCase());
      setFileSize((file.size / 1024 / 1024).toFixed(2) + ' MB');
    }
  };

  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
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
      setFileType(file.type || file.name.split('.').pop().toUpperCase());
      setFileSize((file.size / 1024 / 1024).toFixed(2) + ' MB');
    }
  };

  const sendFile = async (endpoint) => {
    if (!selectedFile) return;
    
    setLoading(true);
    setResult('');
    setShowResult(false);
    
    const formData = new FormData();
    formData.append('file', selectedFile);
    
    try {
      const response = await fetch(`http://localhost:3000/${endpoint}`, {
        method: 'POST',
        body: formData,
      });
      
      const data = await response.text();
      setResult(data);
      
      setTimeout(() => {
        setLoading(false);
        setShowResult(true);
      }, 500);
      
    } catch (error) {
      console.error('Error:', error);
      setResult('Error: Failed to process the file. Please try again.');
      setLoading(false);
      setShowResult(true);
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
            <div className="w-12 h-12 bg-white/10 rounded-full flex items-center justify-center mx-auto">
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
        <div className="bg-white/10 border border-red-400/30 rounded-2xl p-6 text-center">
          <div className="flex items-center justify-center space-x-3 text-red-400">
            <span className="font-semibold text-lg">{result.replace('Error: ', '')}</span>
          </div>
        </div>
      );
    }

    if (isNotes) {
      return (
        <div className="prose prose-invert max-w-none">
          <Markdown 
            rehypePlugins={[rehypeRaw]}
            components={{
              code({node, inline, className, children, ...props}) {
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
              }
            }}
          >
            {result}
          </Markdown>
        </div>
      );
    } else {
      try {
        const slides = JSON.parse(result);
        return (
          <div className="space-y-8">
            {slides.slides && slides.slides.map((slide, index) => (
              <div key={index} className="bg-white/5 rounded-xl p-6 border border-white/20">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-xl font-bold text-white">Slide {index + 1}</h3>
                  <span className="px-3 py-1 bg-blue-500/20 text-blue-300 rounded-full text-sm">
                    {slide.type || 'Content'}
                  </span>
                </div>
                {slide.title && (
                  <h4 className="text-lg font-semibold text-white mb-3">{slide.title}</h4>
                )}
                {slide.content && (
                  <div className="text-gray-300 space-y-2">
                    {Array.isArray(slide.content) ? (
                      <ul className="list-disc list-inside space-y-1">
                        {slide.content.map((item, i) => (
                          <li key={i}>{item}</li>
                        ))}
                      </ul>
                    ) : (
                      <p>{slide.content}</p>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        );
      } catch (e) {
        return (
          <div className="prose prose-invert max-w-none">
            <pre className="whitespace-pre-wrap text-sm">{result}</pre>
          </div>
        );
      }
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-600 via-purple-500 to-pink-400 relative overflow-hidden">
      
      {/* Background Effects */}
      <div className="absolute inset-0 bg-gradient-to-br from-purple-600/20 via-transparent to-pink-400/20"></div>
      
      <div className="relative z-10 min-h-screen p-6">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <h1 className="text-3xl font-bold text-white">AI Document Transformer</h1>
          <div className="flex space-x-3">
            <div className="w-10 h-10 bg-yellow-400 rounded-full flex items-center justify-center">
              <span className="text-lg">💡</span>
            </div>
            <div className="w-10 h-10 bg-orange-400 rounded-full flex items-center justify-center">
              <span className="text-lg">⚙️</span>
            </div>
          </div>
        </div>

        {/* Main Content Grid */}
        <div className="grid lg:grid-cols-3 gap-6 mb-8">
          
          {/* Upload Card */}
          <div className="lg:col-span-1">
            <div className="bg-white/10 backdrop-blur-md rounded-3xl p-8 border border-white/20 shadow-xl h-full">
              <div className="text-center mb-6">
                <div className="w-16 h-16 bg-orange-500 rounded-2xl flex items-center justify-center mx-auto mb-4">
                  <span className="text-2xl text-white">📄</span>
                </div>
                <h2 className="text-xl font-bold text-white mb-2">Upload Document</h2>
                <p className="text-white/70 text-sm mb-1">PDF, TXT, PPT, PPTX, DOC, DOCX</p>
                <p className="text-white/50 text-xs">Max size: 10MB</p>
              </div>

              <label
                htmlFor="file-upload"
                className={`block w-full p-6 text-center cursor-pointer border-2 border-dashed rounded-2xl transition-all duration-300 ${
                  dragActive 
                    ? 'border-white bg-white/20 scale-105' 
                    : selectedFile 
                      ? 'border-green-400 bg-green-500/20' 
                      : 'border-white/50 hover:border-white hover:bg-white/10'
                }`}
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
                  <div className="space-y-3">
                    <div className="w-12 h-12 bg-green-500 rounded-xl flex items-center justify-center mx-auto">
                      <span className="text-white text-lg">✓</span>
                    </div>
                    <div>
                      <p className="font-semibold text-white">{fileName}</p>
                      <div className="flex justify-center space-x-2 mt-2">
                        <span className="px-2 py-1 bg-blue-500/30 rounded-full text-xs text-white">{fileType}</span>
                        <span className="px-2 py-1 bg-purple-500/30 rounded-full text-xs text-white">{fileSize}</span>
                      </div>
                    </div>
                    <p className="text-white/70 text-sm">Click to change file</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center mx-auto">
                      <span className="text-white text-lg">+</span>
                    </div>
                    <div>
                      <p className="font-semibold text-white">Drop your file here</p>
                      <p className="text-white/70 text-sm">or click to browse</p>
                    </div>
                  </div>
                )}
              </label>
            </div>
          </div>

          {/* Notes Generator Card */}
          <div className="lg:col-span-1">
            <div className="bg-gradient-to-br from-orange-500 to-red-500 rounded-3xl p-8 text-white shadow-xl h-full relative overflow-hidden">
              <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full -mr-16 -mt-16"></div>
              
              <div className="relative z-10">
                <div className="flex items-center mb-6">
                  <div className="w-8 h-8 bg-white rounded-lg flex items-center justify-center mr-3">
                    <span className="text-orange-500 text-sm">📝</span>
                  </div>
                  <h2 className="text-xl font-bold">Smart Notes Generator</h2>
                </div>
                
                <p className="text-white/90 mb-6 leading-relaxed">
                  Transform documents into concise, organized notes with key points highlighted.
                </p>
                
                <div className="space-y-3 mb-6">
                  <div className="flex items-center space-x-3">
                    <div className="w-2 h-2 bg-green-400 rounded-full"></div>
                    <span className="text-sm">Automatic summarization</span>
                  </div>
                  <div className="flex items-center space-x-3">
                    <div className="w-2 h-2 bg-green-400 rounded-full"></div>
                    <span className="text-sm">Key concept extraction</span>
                  </div>
                  <div className="flex items-center space-x-3">
                    <div className="w-2 h-2 bg-green-400 rounded-full"></div>
                    <span className="text-sm">Custom organization</span>
                  </div>
                </div>
                
                <button
                  onClick={handleGenerateNotes}
                  disabled={loading || !selectedFile}
                  className="w-full py-3 bg-white/20 hover:bg-white/30 rounded-xl font-medium transition-all duration-200 disabled:opacity-50"
                >
                  Learn more →
                </button>
              </div>
            </div>
          </div>

          {/* Presentation Creator Card */}
          <div className="lg:col-span-1">
            <div className="bg-gradient-to-br from-red-500 to-pink-500 rounded-3xl p-8 text-white shadow-xl h-full relative overflow-hidden">
              <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full -mr-16 -mt-16"></div>
              
              <div className="relative z-10">
                <div className="flex items-center mb-6">
                  <div className="w-8 h-8 bg-white rounded-lg flex items-center justify-center mr-3">
                    <span className="text-red-500 text-sm">🎯</span>
                  </div>
                  <h2 className="text-xl font-bold">Presentation Creator</h2>
                </div>
                
                <p className="text-white/90 mb-6 leading-relaxed">
                  Instantly convert any document into professional slide presentations.
                </p>
                
                <div className="space-y-3 mb-6">
                  <div className="flex items-center space-x-3">
                    <div className="w-2 h-2 bg-green-400 rounded-full"></div>
                    <span className="text-sm">Beautiful templates</span>
                  </div>
                  <div className="flex items-center space-x-3">
                    <div className="w-2 h-2 bg-green-400 rounded-full"></div>
                    <span className="text-sm">Auto-generated visuals</span>
                  </div>
                  <div className="flex items-center space-x-3">
                    <div className="w-2 h-2 bg-green-400 rounded-full"></div>
                    <span className="text-sm">Export ready formats</span>
                  </div>
                </div>
                
                <button
                  onClick={handleGeneratePresentation}
                  disabled={loading || !selectedFile}
                  className="w-full py-3 bg-white/20 hover:bg-white/30 rounded-xl font-medium transition-all duration-200 disabled:opacity-50"
                >
                  Learn more →
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Section */}
        <div className="grid lg:grid-cols-2 gap-6 mb-8">
          
          {/* AI Processing Options */}
          <div className="bg-white/10 backdrop-blur-md rounded-3xl p-8 border border-white/20 shadow-xl">
            <div className="flex items-center mb-6">
              <span className="text-2xl mr-3">🔧</span>
              <h2 className="text-xl font-bold text-white">AI Processing Options</h2>
            </div>
            
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium text-white">Extract Key Concepts</p>
                  <p className="text-sm text-white/70">Identify important ideas and terms</p>
                </div>
                <div className="w-12 h-6 bg-purple-500 rounded-full relative">
                  <div className="absolute right-1 top-1 w-4 h-4 bg-white rounded-full"></div>
                </div>
              </div>
              
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium text-white">Include References</p>
                  <p className="text-sm text-white/70">Add citation sources to generated content</p>
                </div>
                <div className="w-12 h-6 bg-purple-500 rounded-full relative">
                  <div className="absolute right-1 top-1 w-4 h-4 bg-white rounded-full"></div>
                </div>
              </div>
              
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium text-white">Advanced Visualization</p>
                  <p className="text-sm text-white/70">Create charts and graphs from data</p>
                </div>
                <div className="w-12 h-6 bg-purple-500 rounded-full relative">
                  <div className="absolute right-1 top-1 w-4 h-4 bg-white rounded-full"></div>
                </div>
              </div>
            </div>
          </div>

          {/* Output Customization */}
          <div className="bg-white/10 backdrop-blur-md rounded-3xl p-8 border border-white/20 shadow-xl">
            <div className="flex items-center mb-6">
              <span className="text-2xl mr-3">⚙️</span>
              <h2 className="text-xl font-bold text-white">Output Customization</h2>
            </div>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-white mb-2">Presentation Style</label>
                <select className="w-full p-3 bg-white/10 border border-white/20 rounded-xl text-white">
                  <option>Professional</option>
                </select>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-white mb-2">Notes Format</label>
                <select className="w-full p-3 bg-white/10 border border-white/20 rounded-xl text-white">
                  <option>Bullet Points</option>
                </select>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-white mb-2">Summarization Level</label>
                <div className="flex items-center space-x-3">
                  <span className="text-sm text-white">Detailed</span>
                  <div className="flex-1 h-2 bg-white/20 rounded-full">
                    <div className="w-3/4 h-full bg-gradient-to-r from-orange-500 to-red-500 rounded-full"></div>
                  </div>
                  <span className="text-sm text-white">Concise</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Action Section */}
        <div className="bg-gradient-to-r from-orange-500 to-red-500 rounded-3xl p-8 text-white shadow-xl">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-bold mb-2">Ready to transform your documents?</h2>
              <p className="text-white/90">Upload a file to get started or try our demo document.</p>
            </div>
            <div className="flex space-x-4">
              <button className="px-6 py-3 bg-white/20 hover:bg-white/30 rounded-xl font-medium transition-all duration-200">
                Try Demo
              </button>
              <button 
                onClick={() => document.getElementById('file-upload').click()}
                className="px-6 py-3 bg-white text-orange-500 hover:bg-white/90 rounded-xl font-medium transition-all duration-200 flex items-center space-x-2"
              >
                <span>📎</span>
                <span>Upload File</span>
              </button>
            </div>
          </div>
        </div>

        {/* Loading State */}
        {loading && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50">
            <div className="bg-white/10 backdrop-blur-md rounded-3xl p-12 text-center border border-white/20">
              <div className="w-16 h-16 border-4 border-white/30 border-t-white rounded-full animate-spin mx-auto mb-6"></div>
              <h3 className="text-xl font-bold text-white mb-2">{processingStep}</h3>
              <div className="w-64 h-2 bg-white/20 rounded-full mb-4">
                <div 
                  className="h-full bg-gradient-to-r from-orange-500 to-red-500 rounded-full transition-all duration-300"
                  style={{ width: `${progress}%` }}
                ></div>
              </div>
              <p className="text-white/70">{Math.round(progress)}% Complete</p>
            </div>
          </div>
        )}

        {/* Results Section */}
        {result && showResult && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-6">
            <div className="bg-white/10 backdrop-blur-md rounded-3xl p-8 border border-white/20 max-w-4xl w-full max-h-[80vh] overflow-hidden">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-2xl font-bold text-white flex items-center space-x-3">
                  <span>{isNotes ? '📝 Generated Notes' : '🎯 Generated Presentation'}</span>
                </h2>
                <div className="flex space-x-3">
                  <button 
                    onClick={() => navigator.clipboard.writeText(typeof result === 'string' ? result : JSON.stringify(result, null, 2))}
                    className="px-4 py-2 bg-white/20 hover:bg-white/30 text-white rounded-xl transition-all duration-200"
                  >
                    Copy
                  </button>
                  <button 
                    onClick={() => setShowResult(false)}
                    className="px-4 py-2 bg-red-500/20 hover:bg-red-500/30 text-white rounded-xl transition-all duration-200"
                  >
                    Close
                  </button>
                </div>
              </div>
              
              <div className="max-h-[60vh] overflow-y-auto bg-white/5 rounded-2xl p-6">
                {renderResult()}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default App;
