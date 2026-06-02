import { useEffect, useMemo, useState, useRef } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { io, Socket } from "socket.io-client";
import {
  ArrowLeft,
  Mic,
  MicOff,
  ThumbsDown,
  ThumbsUp,
  Send,
  Timer,
  Trash2,
} from "lucide-react";
import VoiceVisualizer from "./VoiceVisualizer";
import { fetchDebate, submitArgumentForScoring } from "@/lib/debateService";
import { getAuthToken, getCurrentUser } from "@/lib/authService";
import { useSpeechRecognition } from "@/hooks/useSpeechRecognition";
import { toast } from "sonner";

interface DebateMeta {
  id: string;
  title: string;
  description: string;
  createdBy?: number;
  status?: 'pending' | 'active' | 'completed';
  debaters?: any[];
  spectators?: any[];
  durationMinutes?: number;
  createdAt?: string;
  startedAt?: string;
  endedAt?: string;
}

interface DebateMessage {
  id: string;
  text: string;
  author: string;
  timestamp: number;
  votes: number;
}

interface DebateEndedPayload {
  debateId: string;
  endedAt: string;
  winner?: string;
  scores?: {
    debater_A: number;
    debater_B: number;
  };
}

type Role = "debater_A" | "debater_B" | "spectator";

const DebateRoom = () => {
  const { topicId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();

  const initialDebate = (location.state?.debate as DebateMeta) || null;
  const initialRole: Role = location.state?.role || "spectator";

  const [role, setRole] = useState<Role>(initialRole);
  const [debate, setDebate] = useState<DebateMeta | null>(initialDebate);
  const [messages, setMessages] = useState<DebateMessage[]>([]);
  const [socket, setSocket] = useState<Socket | null>(null);
  const [socketError, setSocketError] = useState<string | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [transcription, setTranscription] = useState("");
  const [textArgument, setTextArgument] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [level, setLevel] = useState(0);
  const [timeLeft, setTimeLeft] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [debateStatus, setDebateStatus] = useState<'pending' | 'active' | 'completed'>('pending');
  const [showWinner, setShowWinner] = useState(false);
  const [winner, setWinner] = useState<string | null>(null);
  const [canDelete, setCanDelete] = useState(false);
  const authToken = getAuthToken();

  const audioContextRef = useRef<AudioContext | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recordingRef = useRef<boolean>(false);

  const debaterCount = debate?.debaters?.length || 0;
  const waitingForOpponent = role !== "spectator" && debaterCount < 2;
  const debateStarted = debateStatus === 'active' || (Boolean(debate?.startedAt) && debaterCount >= 2);
  const debateEnded = debateStatus === 'completed' || timeLeft === 0;

  // ✅ Web Speech API Integration
  const {
    isListening,
    transcript: webSpeechTranscript,
    startListening: startWebSpeech,
    stopListening: stopWebSpeech,
    resetTranscript: resetWebTranscript
  } = useSpeechRecognition({
    onTranscript: (text) => {
      setTranscription(text);
      setTextArgument(text); // Auto-populate text input
    },
    onError: (err) => {
      setError(err);
      setIsRecording(false);
    },
    onStart: () => setIsRecording(true),
    onEnd: () => setIsRecording(false)
  });

  useEffect(() => {
    const loadDebate = async () => {
      if (!topicId) return;
      if (initialDebate) return;

      setIsLoading(true);
      setLoadError(null);
      try {
        const response = await fetchDebate(topicId);
        setDebate(response);
        setDebateStatus(response.status || 'pending');
        
        // Initialize timer to show duration
        const durationSeconds = (response.durationMinutes || 5) * 60;
        setTimeLeft(durationSeconds);
        
        // Check if current user is the creator
        const currentUser = getCurrentUser();
        if (currentUser && response.createdBy === currentUser.userId) {
          setCanDelete(true);
        }
      } catch (error) {
        console.error("Failed to load debate:", error);
        setLoadError("Unable to load debate room. Please refresh or return to the dashboard.");
      } finally {
        setIsLoading(false);
      }
    };

    loadDebate();
  }, [topicId, initialDebate]);

  // Initialize timer when debate is loaded
  useEffect(() => {
    if (debate && timeLeft === null) {
      const durationSeconds = (debate.durationMinutes || 5) * 60;
      setTimeLeft(durationSeconds);
    }
  }, [debate, timeLeft]);

  useEffect(() => {
    if (!topicId || !authToken) return;

    const apiBase = import.meta.env.VITE_API_URL || 'http://localhost:5001/api';
    const socketUrl = apiBase.replace('/api', ''); // Remove /api suffix for socket.io

    const socketInstance = io(socketUrl, {
      auth: { token: authToken },
      transports: ["websocket"],
      reconnectionAttempts: 5,
      timeout: 10000
    });

    setSocket(socketInstance);

    socketInstance.on('connect', () => {
      setSocketError(null);
      socketInstance.emit('join_debate', topicId);
    });

    socketInstance.on('connect_error', (err) => {
      setSocketError(err.message || 'Realtime connection failed');
    });

    socketInstance.on('disconnect', (reason) => {
      setSocketError(`Disconnected: ${reason}`);
    });

    socketInstance.on('error', (payload) => {
      setSocketError(payload?.message || 'Realtime error');
    });

    socketInstance.on('role_assigned', (payload: { role: Role }) => {
      if (payload?.role) setRole(payload.role);
    });

    socketInstance.on('debate_messages_update', (data: DebateMessage[]) => {
      setMessages(data);
    });

    socketInstance.on('debate_started', ({ startedAt, durationMinutes }) => {
      setDebate((prev) => (prev ? { ...prev, startedAt, status: 'active' } : prev));
      setDebateStatus('active');
    });

    // ✅ Timer synchronization - listen to server broadcasts
    socketInstance.on('timer_update', ({ remainingSeconds, totalSeconds, isActive }) => {
      setTimeLeft(remainingSeconds);
      if (isActive) {
        setDebateStatus('active');
      }
      setDebate((prev) => 
        prev ? { ...prev, status: isActive ? 'active' : 'completed' } : prev
      );
    });

    socketInstance.on('debate_ended', (payload: DebateEndedPayload) => {
      setDebate((prev) => (prev ? { ...prev, status: 'completed', endedAt: payload.endedAt } : prev));
      setDebateStatus('completed');
      setTimeLeft(0);
      stopSpeaking();
      setError('Debate time is over.');
      
      // Show winner announcement
      if (payload.winner) {
        setWinner(payload.winner);
        setShowWinner(true);
        toast.success(`Debate ended! Winner: ${payload.winner}`);
      } else {
        setShowWinner(true);
        toast.info('Debate time is up!');
      }
    });

    socketInstance.on('user_joined', (payload: { role: string; participants: any[]; userId?: number }) => {
      // Update debate with new participant count
      if (payload?.participants) {
        const debaters = payload.participants.filter((p: any) => p.role === 'debater_A' || p.role === 'debater_B');
        const spectators = payload.participants.filter((p: any) => p.role === 'spectator');
        setDebate((prev) => (prev ? { ...prev, debaters, spectators } : prev));
        
        // Check if current user is the creator to enable delete
        if (debate && payload.userId === debate.createdBy) {
          setCanDelete(true);
        }
      }
    });

    socketInstance.on('live_transcript_update', (data: {
      text: string;
      speaker: string;
      timestamp: number;
      debateId: string;
    }) => {
      setTranscription(data.text);
      setError(null);
    });

    socketInstance.on('speech_ready', () => {
      setError(null);
    });

    socketInstance.on('speech_error', (data: { error: string }) => {
      setError(data.error);
      setIsRecording(false);
      recordingRef.current = false;
    });

    socketInstance.on('speech_disconnected', () => {
      setIsRecording(false);
      recordingRef.current = false;
    });

    return () => {
      socketInstance.emit('leave_debate', topicId);
      socketInstance.disconnect();
    };
  }, [topicId, authToken]);

  useEffect(() => {
    if (!debate) return;

    // Timer is now handled by server via socket events
    // No need for local timer calculation
    return () => {
      // Cleanup if needed
    };
  }, [debate?.startedAt]);

  const formatTime = (seconds: number | null) => {
    if (seconds === null) return '0:00';
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const startSpeaking = async () => {
    if (!topicId) return;

    if (waitingForOpponent) {
      setError("Waiting for another debater to join.");
      return;
    }

    if (debateEnded) {
      setError("Debate time is over.");
      return;
    }

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setError(
        "Microphone access is not supported. Open the app using localhost in Chrome or Edge."
      );
      return;
    }

    if (!socket) {
      setSocketError('Real-time connection unavailable. Please refresh the room.');
      return;
    }

    try {
      setError(null);

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          sampleRate: 16000,
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });

      streamRef.current = stream;

      const AudioContextClass =
        window.AudioContext || (window as any).webkitAudioContext;

      const audioContext = new AudioContextClass({
        sampleRate: 16000,
      });

      audioContextRef.current = audioContext;

      if (audioContext.state === "suspended") {
        await audioContext.resume();
      }

      const source = audioContext.createMediaStreamSource(stream);
      const processor = audioContext.createScriptProcessor(4096, 1, 1);
      processorRef.current = processor;

      processor.onaudioprocess = (event) => {
        if (!recordingRef.current) return;

        const inputData = event.inputBuffer.getChannelData(0);

        let sum = 0;
        for (let i = 0; i < inputData.length; i++) {
          sum += Math.abs(inputData[i]);
        }

        const average = sum / inputData.length;
        const currentLevel = Math.min(100, average * 1000);
        setLevel(currentLevel);

        const int16Array = new Int16Array(inputData.length);

        for (let i = 0; i < inputData.length; i++) {
          int16Array[i] = Math.max(
            -32768,
            Math.min(32767, inputData[i] * 32767)
          );
        }

        if (socket) {
          socket.emit("send_audio_data", {
            debateId: topicId,
            audioData: Array.from(int16Array),
          });
        }
      };

      source.connect(processor);
      processor.connect(audioContext.destination);

      recordingRef.current = true;
      setIsRecording(true);

      socket.emit("start_speech_to_text", {
        debateId: topicId,
        mode: "transcript",
      });
    } catch (error) {
      console.error("Recording error:", error);
      setError(
        `Could not access microphone: ${
          error instanceof Error ? error.message : "Unknown error"
        }`
      );
      setIsRecording(false);
      recordingRef.current = false;
    }
  };

  const stopSpeaking = () => {
    recordingRef.current = false;
    setIsRecording(false);
    setLevel(0);

    if (processorRef.current) {
      try {
        processorRef.current.disconnect();
      } catch {
        console.log("Processor already disconnected");
      }
    }

    if (audioContextRef.current) {
      audioContextRef.current.close();
    }

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
    }

    processorRef.current = null;
    audioContextRef.current = null;
    streamRef.current = null;

    if (topicId && socket) {
      socket.emit("stop_speech_to_text", { debateId: topicId });
    }
  };

  const clearTranscription = () => {
    setTranscription("");
  };

  const getAuthorName = () => {
    if (role === "debater_A") return "Debater A";
    if (role === "debater_B") return "Debater B";
    return "User";
  };

  const handleDeleteDebate = async () => {
    if (!topicId) return;
    
    const confirmed = window.confirm('Are you sure you want to delete this debate? This action cannot be undone.');
    if (!confirmed) return;

    try {
      const headers = {
        'Authorization': `Bearer ${authToken}`,
        'Content-Type': 'application/json'
      };
      
      const response = await fetch(
        `${import.meta.env.VITE_API_URL || 'http://localhost:5001/api'}/debates/${topicId}`,
        {
          method: 'DELETE',
          headers
        }
      );

      if (!response.ok) {
        throw new Error('Failed to delete debate');
      }

      toast.success('Debate deleted successfully');
      navigate('/debate');
    } catch (error: any) {
      toast.error(error.message || 'Failed to delete debate');
    }
  };

  const sendMessageToDebate = async (text: string) => {
    if (!topicId) {
      setError('Debate ID not available');
      return;
    }
    
    if (!debate) {
      setError('Debate data not loaded. Please refresh the page.');
      return;
    }

    const cleanText = text.trim();
    if (!cleanText) return;

    try {
      // First, submit argument for AI scoring
      console.log('📤 Submitting argument for AI scoring...');
      console.log('Debate data:', { debateId: topicId, debateTitle: debate.title, argumentLength: cleanText.length });
      
      const scoringResult = await submitArgumentForScoring({
        debateId: topicId,
        argumentText: cleanText,
        debateTopic: debate.title,
        aiProvider: 'mock', // Can be configurable
      });

      console.log('✅ Argument scored:', scoringResult);

      // Then, emit socket message to broadcast to all participants
      const message: DebateMessage = {
        id: scoringResult.messageId,
        text: cleanText,
        author: getAuthorName(),
        timestamp: Date.now(),
        votes: 0,
      };

      socket?.emit("send_message", {
        debateId: topicId,
        message,
      });

      toast.success(`Argument submitted! Score: ${scoringResult.scores.overall_score.toFixed(0)}/100`);
    } catch (error: any) {
      console.error('❌ Error submitting argument:', error);
      toast.error(error.message || 'Failed to score argument');
    }
  };

  const handleStopSpeaking = async () => {
    stopSpeaking();

    const text = transcription.trim();

    if (!text) return;

    await sendMessageToDebate(text);
    clearTranscription();
  };

  const sendTextArgument = async () => {
    if (waitingForOpponent) {
      setError("Waiting for another debater to join.");
      return;
    }

    if (debateEnded) {
      setError("Debate time is over.");
      return;
    }

    if (!textArgument.trim()) {
      setError("Please enter an argument.");
      return;
    }

    setError(null);
    
    await sendMessageToDebate(textArgument);
    setTextArgument("");
  };

  const voteMessage = (messageId: string, delta: 1 | -1) => {
    if (!topicId) return;

    socket.emit("vote_message", {
      debateId: topicId,
      messageId,
      userId: socket.id,
      delta,
    });
  };

  const roleLabel =
    role === "debater_A"
      ? "You are Debater A"
      : role === "debater_B"
      ? "You are Debater B"
      : "You are a Spectator";

  const timerStatus = waitingForOpponent
    ? "Waiting to Start"
    : debateEnded
    ? "Time Over"
    : debateStarted
    ? "Debate Started"
    : "Waiting to Start";

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center px-4">
        <div className="max-w-xl w-full rounded-3xl bg-white p-8 shadow-lg text-center">
          <div className="mb-4 text-xl font-semibold">Loading debate room...</div>
          <p className="text-sm text-muted-foreground">
            Fetching the debate details. This may take a moment.
          </p>
        </div>
      </div>
    );
  }

  if (!debate) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center px-4">
        <div className="max-w-xl w-full rounded-3xl bg-white p-8 shadow-lg text-center">
          <div className="mb-4 text-xl font-semibold">Debate room unavailable</div>
          <p className="text-sm text-muted-foreground mb-6">
            {loadError || "No debate room was found for this link."}
          </p>
          <div className="flex justify-center gap-3">
            <button
              onClick={() => navigate("/dashboard")}
              className="px-5 py-3 rounded-lg bg-primary text-primary-foreground font-semibold"
            >
              Back to Dashboard
            </button>
            <button
              onClick={() => window.location.reload()}
              className="px-5 py-3 rounded-lg border border-muted-foreground text-muted-foreground"
            >
              Refresh
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-7xl mx-auto px-4 py-6">
        <div className="flex items-center justify-between gap-3 mb-6">
          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate("/dashboard")}
              className="p-2 rounded-lg bg-secondary hover:bg-secondary/80"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>

            <div>
              <h1 className="text-2xl font-bold">
                {debate?.title || "Live Debate"}
              </h1>

              {debate?.description && (
                <p className="text-sm text-muted-foreground mt-1">
                  {debate.description}
                </p>
              )}

              <p className="text-xs text-muted-foreground mt-1">{roleLabel}</p>
            </div>
          </div>

          {canDelete && (
            <button
              onClick={handleDeleteDebate}
              className="p-2 rounded-lg bg-red-100 hover:bg-red-200 text-red-600"
              title="Delete this debate"
            >
              <Trash2 className="w-5 h-5" />
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <div className="card-base p-6">
              <div className="mb-4 flex flex-wrap items-center justify-center gap-3">
                <div className="px-4 py-2 rounded-xl bg-secondary font-semibold flex items-center gap-2">
                  <Timer className="w-4 h-4" />
                  Time Left: {formatTime(timeLeft)}
                </div>

                <span
                  className={`text-sm font-medium ${
                    debateEnded
                      ? "text-red-600"
                      : waitingForOpponent
                      ? "text-yellow-600"
                      : "text-green-600"
                  }`}
                >
                  {timerStatus}
                </span>
              </div>

              {role === "spectator" ? (
                <div className="text-muted-foreground py-6 text-center">
                  Spectators can watch the debate, but cannot send arguments.
                </div>
              ) : (
                <>
                  {waitingForOpponent && (
                    <div className="mb-4 p-4 rounded-xl bg-yellow-50 text-yellow-700 border border-yellow-200 text-center font-medium">
                      Waiting for another debater to join. The timer will start
                      when 2 debaters are inside the room.
                    </div>
                  )}

                  {debateEnded && (
                    <div className="mb-4 p-4 rounded-xl bg-red-50 text-red-700 border border-red-200 text-center font-medium">
                      Debate time is over. You cannot send more arguments.
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-[1fr_auto] gap-4 items-start">
                    <div className="space-y-3">
                      <textarea
                        value={textArgument}
                        onChange={(e) => setTextArgument(e.target.value)}
                        placeholder={
                          waitingForOpponent
                            ? "Waiting for another debater to join..."
                            : "Type your debate argument here..."
                        }
                        disabled={waitingForOpponent || debateEnded}
                        className="input-base min-h-[150px] resize-none"
                      />

                      <button
                        onClick={sendTextArgument}
                        disabled={
                          waitingForOpponent ||
                          debateEnded ||
                          !textArgument.trim()
                        }
                        className="btn-primary w-full py-3 flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        <Send className="w-4 h-4" />
                        Send Text Argument
                      </button>
                    </div>

                    <div className="flex flex-col items-center gap-4">
                      <button
                        onClick={
                          isRecording ? handleStopSpeaking : startSpeaking
                        }
                        disabled={waitingForOpponent || debateEnded}
                        className="px-6 py-3 rounded-xl bg-primary text-primary-foreground flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
                      >
                        {waitingForOpponent ? (
                          <>
                            <Mic className="w-5 h-5" />
                            Waiting
                          </>
                        ) : isRecording ? (
                          <>
                            <MicOff className="w-5 h-5" />
                            Stop Speech
                          </>
                        ) : (
                          <>
                            <Mic className="w-5 h-5" />
                            Speech to Text
                          </>
                        )}
                      </button>

                      <VoiceVisualizer level={level} active={isRecording} />
                    </div>
                  </div>

                  <div className="mt-4 min-h-[80px] p-4 bg-secondary rounded-lg text-left text-sm">
                    {transcription ||
                      "Speech transcription will appear here..."}
                  </div>

                  {(socketError || error) && (
                    <div className="text-red-500 mt-2 text-sm text-center">
                      {socketError || error}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>

          <div className="card-base p-4 max-h-[70vh] overflow-y-auto">
            <h2 className="text-lg font-bold mb-3">Debate Transcript</h2>

            {messages.length === 0 && (
              <p className="text-muted-foreground text-sm">
                No arguments yet. Once debaters speak or type, transcripts will
                appear here.
              </p>
            )}

            <div className="space-y-3">
              {messages.map((msg) => (
                <div key={msg.id} className="p-3 rounded-lg bg-secondary">
                  <div className="flex justify-between items-center mb-1">
                    <span className="text-xs text-muted-foreground">
                      {msg.author} •{" "}
                      {new Date(msg.timestamp).toLocaleTimeString()}
                    </span>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => voteMessage(msg.id, 1)}
                        className="p-1 rounded bg-primary/10"
                      >
                        <ThumbsUp className="w-4 h-4" />
                      </button>

                      <span className="text-sm font-semibold w-6 text-center">
                        {msg.votes}
                      </span>

                      <button
                        onClick={() => voteMessage(msg.id, -1)}
                        className="p-1 rounded bg-destructive/10"
                      >
                        <ThumbsDown className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <p className="text-sm">{msg.text}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Winner Announcement Modal */}
        {showWinner && debateEnded && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-2xl p-8 max-w-md w-full shadow-2xl text-center">
              <div className="mb-4 text-5xl">🎉</div>
              <h2 className="text-2xl font-bold mb-4">Debate Ended!</h2>
              
              {winner ? (
                <>
                  <p className="text-lg mb-6 text-gray-600">
                    <span className="font-bold text-primary">{winner}</span> wins the debate!
                  </p>
                </>
              ) : (
                <p className="text-lg mb-6 text-gray-600">
                  The debate time has ended. Well played everyone!
                </p>
              )}

              <div className="flex gap-3">
                <button
                  onClick={() => setShowWinner(false)}
                  className="flex-1 px-4 py-2 bg-secondary rounded-lg hover:bg-secondary/80"
                >
                  Stay
                </button>
                <button
                  onClick={() => navigate("/dashboard")}
                  className="flex-1 px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90"
                >
                  Back to Dashboard
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default DebateRoom;