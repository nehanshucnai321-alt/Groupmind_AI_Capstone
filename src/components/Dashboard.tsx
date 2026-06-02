import { useEffect, useState } from "react";
import { Plus, X, Users, Clock, Trash2, Timer } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { getCurrentUser } from "@/lib/authService";
import { fetchDebates, createDebate, joinDebate, deleteDebate } from "@/lib/debateService";

interface Debate {
  id: string;
  title: string;
  description: string;
  createdBy: string;
  debaters: string[];
  spectators: string[];
  durationMinutes: number;
  createdAt: string;
  startedAt?: string;
}

interface DashboardProps {
  userName: string;
}

const Dashboard = ({ userName }: DashboardProps) => {
  const navigate = useNavigate();
  const currentUser = getCurrentUser();

  const userEmail = currentUser?.email || userName;

  const [debates, setDebates] = useState<Debate[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({
    title: "",
    description: "",
    durationMinutes: 5,
  });

  useEffect(() => {
    const loadDebates = async () => {
      try {
        const data = await fetchDebates();
        // Normalize debates from API to ensure consistent structure
        const normalized = (data || []).map((debate: any) => ({
          ...debate,
          debaters: Array.isArray(debate.debaters) ? debate.debaters : [],
          spectators: Array.isArray(debate.spectators) ? debate.spectators : [],
          durationMinutes: debate.durationMinutes || 5,
        }));
        setDebates(normalized);
      } catch (error) {
        console.error("Failed to load debates:", error);
        setDebates([]);
      }
    };

    loadDebates();
  }, []);

  const createDebateHandler = async () => {
    if (!form.title.trim()) {
      alert("Please enter a debate title.");
      return;
    }

    try {
      const debate = await createDebate({
        title: form.title.trim(),
        description: form.description.trim(),
        durationMinutes: Number(form.durationMinutes),
      });

      setForm({
        title: "",
        description: "",
        durationMinutes: 5,
      });

      setShowModal(false);

      navigate(`/debate/${debate.id}`, {
        state: {
          debate,
          role: "debater_A",
        },
      });
    } catch (error) {
      console.error("Failed to create debate:", error);
      alert("Failed to create debate. Please try again.");
    }
  };

  const joinAsDebater = async (id: string) => {
    try {
      const debate = await joinDebate(id, 'debater');

      navigate(`/debate/${id}`, {
        state: {
          debate,
          role: "debater_B",
        },
      });
    } catch (error) {
      console.error("Failed to join debate:", error);
      alert("Failed to join debate. The room may be full or doesn't exist.");
    }
  };

  const joinAsSpectator = async (id: string) => {
    try {
      const debate = await joinDebate(id, 'spectator');

      navigate(`/debate/${id}`, {
        state: {
          debate,
          role: "spectator",
        },
      });
    } catch (error) {
      console.error("Failed to join debate:", error);
      alert("Failed to join debate. Please try again.");
    }
  };

  const deleteDebateHandler = async (id: string) => {
    const confirmDelete = window.confirm(
      "Are you sure you want to delete this debate room?"
    );

    if (!confirmDelete) return;

    try {
      await deleteDebate(id);
      const updatedDebates = debates.filter((d) => d.id !== id);
      setDebates(updatedDebates);
    } catch (error) {
      console.error("Failed to delete debate:", error);
      alert("Failed to delete debate. You may not have permission.");
    }
  };

  return (
    <div className="container mx-auto px-4 py-8">
      <h1 className="text-3xl font-bold mb-8">Welcome, {userName}</h1>

      <button
        onClick={() => setShowModal(true)}
        className="btn-primary flex items-center gap-2 px-6 py-3 mb-8"
      >
        <Plus size={20} />
        Start Debate
      </button>

      {debates.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          No debates created yet. Start your first debate.
        </div>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {debates.map((debate) => {
            const joinedAsDebater = debate.debaters.includes(userEmail);
            const joinedAsSpectator = debate.spectators.includes(userEmail);
            const totalJoined =
              debate.debaters.length + debate.spectators.length;
            const roomFull = debate.debaters.length >= 2 && !joinedAsDebater;
            const canDelete = debate.createdBy === userEmail;
            const isWaiting = debate.debaters.length < 2;

            let debateButtonText = "Join Debate";

            if (joinedAsDebater) {
              debateButtonText = "Rejoin Room";
            } else if (roomFull) {
              debateButtonText = "Room Full";
            }

            return (
              <div key={debate.id} className="card-base p-6">
                <div className="flex justify-between gap-4">
                  <div>
                    <h2 className="text-xl font-bold mb-2">{debate.title}</h2>

                    <p className="text-muted-foreground mb-4">
                      {debate.description || "Live 1v1 AI debate room"}
                    </p>
                  </div>

                  {canDelete && (
                    <button
                      onClick={() => deleteDebateHandler(debate.id)}
                      className="h-10 w-10 flex items-center justify-center rounded-lg bg-red-100 text-red-600 hover:bg-red-200 transition"
                      title="Delete room"
                    >
                      <Trash2 size={18} />
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground mb-4">
                  <span className="flex items-center gap-1">
                    <Users size={16} />
                    {totalJoined} joined
                  </span>

                  <span className="flex items-center gap-1">
                    <Clock size={16} />
                    {isWaiting ? "Waiting" : "Live"}
                  </span>

                  <span className="flex items-center gap-1">
                    <Timer size={16} />
                    {debate.durationMinutes} min
                  </span>
                </div>

                {isWaiting && (
                  <p className="text-sm text-yellow-600 mb-4">
                    Waiting for another debater to join.
                  </p>
                )}

                <div className="flex gap-2">
                  <button
                    onClick={() => joinAsDebater(debate.id)}
                    disabled={roomFull}
                    className={`flex-1 px-4 py-2 rounded-lg font-semibold transition ${
                      roomFull
                        ? "bg-gray-300 text-gray-500 cursor-not-allowed"
                        : "bg-primary text-primary-foreground hover:opacity-90"
                    }`}
                  >
                    {debateButtonText}
                  </button>

                  <button
                    onClick={() => joinAsSpectator(debate.id)}
                    className="flex-1 px-4 py-2 rounded-lg bg-secondary hover:bg-secondary/80 text-secondary-foreground font-semibold transition"
                  >
                    {joinedAsSpectator ? "Rejoin Spectate" : "Spectate"}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 px-4">
          <div className="bg-background rounded-2xl p-8 w-full max-w-md relative">
            <button
              onClick={() => setShowModal(false)}
              className="absolute top-4 right-4 p-2 rounded-lg hover:bg-secondary"
            >
              <X size={20} />
            </button>

            <h2 className="text-2xl font-bold mb-6">Create New Debate</h2>

            <div className="space-y-4">
              <input
                type="text"
                placeholder="Debate title"
                value={form.title}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    title: e.target.value,
                  }))
                }
                className="input-base"
              />

              <textarea
                placeholder="Debate description"
                value={form.description}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    description: e.target.value,
                  }))
                }
                className="input-base min-h-[120px] resize-none"
              />

              <select
                value={form.durationMinutes}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    durationMinutes: Number(e.target.value),
                  }))
                }
                className="input-base"
              >
                <option value={1}>1 minute</option>
                <option value={3}>3 minutes</option>
                <option value={5}>5 minutes</option>
                <option value={10}>10 minutes</option>
                <option value={15}>15 minutes</option>
                <option value={30}>30 minutes</option>
              </select>

              <button onClick={createDebateHandler} className="btn-primary w-full py-3">
                Create Debate
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Dashboard;