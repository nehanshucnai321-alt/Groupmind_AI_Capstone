import { Users } from "lucide-react";

interface Props {
  id: string;
  title: string;
  description: string;
  debaters: number;    // Count of actual debaters
  spectators?: number; // Count of spectators (optional)
  onJoin: (id: string) => void;
  onSpectate: (id: string) => void;
  onDelete?: (id: string) => void;
  isAdmin?: boolean;
  status?: 'pending' | 'active' | 'completed';
}

const TopicCard = ({
  id,
  title,
  description,
  debaters = 0,
  spectators = 0,
  onJoin,
  onSpectate,
  onDelete,
  isAdmin = false,
  status = 'pending'
}: Props) => {
  const roomFull = debaters >= 2;
  const totalParticipants = debaters + (spectators || 0);
  
  // Status badge color
  const statusColors: { [key: string]: string } = {
    pending: 'bg-yellow-100 text-yellow-700',
    active: 'bg-green-100 text-green-700',
    completed: 'bg-gray-100 text-gray-700'
  };
  
  const statusText: { [key: string]: string } = {
    pending: 'Waiting',
    active: 'Live',
    completed: 'Ended'
  };

  return (
    <div className="card-base p-6 rounded-xl card-hover">
      <div className="flex justify-between items-start mb-2">
        <h3 className="text-lg font-semibold">{title}</h3>
        <span className={`px-2 py-1 rounded-full text-xs font-semibold ${statusColors[status]}`}>
          {statusText[status]}
        </span>
      </div>
      <p className="text-sm text-muted-foreground mb-4">{description}</p>

      <div className="flex items-center justify-between gap-2 text-sm mb-4">
        <div className="flex items-center gap-2">
          <Users className="w-4 h-4" />
          <span>
            <strong>{debaters}/2</strong> joined
            {spectators ? ` • ${spectators} watching` : ''}
          </span>
        </div>
      </div>

      <div className="flex gap-3">
        <button
          disabled={roomFull || status === 'completed'}
          onClick={() => onJoin(id)}
          className={`flex-1 px-4 py-2 rounded-lg font-semibold transition ${
            roomFull || status === 'completed'
              ? "bg-gray-300 text-gray-500 cursor-not-allowed"
              : "bg-primary text-primary-foreground hover:opacity-90"
          }`}
        >
          {roomFull ? "Room Full" : status === 'completed' ? "Ended" : "Join Debate"}
        </button>

        <button
          disabled={status === 'completed'}
          onClick={() => onSpectate(id)}
          className={`flex-1 px-4 py-2 rounded-lg font-semibold transition ${
            status === 'completed'
              ? "bg-gray-200 text-gray-500 cursor-not-allowed"
              : "bg-secondary hover:bg-secondary/80 text-secondary-foreground"
          }`}
        >
          Watch
        </button>

        {isAdmin && (
          <button
            onClick={() => onDelete?.(id)}
            className="px-4 py-2 rounded-lg bg-red-100 text-red-600 hover:bg-red-200 font-semibold transition"
          >
            Delete
          </button>
        )}
      </div>
    </div>
  );
};

export default TopicCard;
