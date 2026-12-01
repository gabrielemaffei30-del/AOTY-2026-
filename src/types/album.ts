export type SortMode = 'votes' | 'comments' | 'recent';

export interface Album {
  id: string;
  title: string;
  artist: string;
  label: string;
  year: number;
  tracksCount: number;
  duration: string;
  coverUrl?: string;
  verifiedCatalogId?: string;
  coverAccent: string;
  coverMotif: 'vinyl' | 'arch' | 'grid' | 'wave';
  description: string;
  votes: number;
  voterIds: string[];
  createdAt: string;
}

export interface RankedAlbum extends Album {
  rank: number;
  commentCount: number;
  voteShare: number;
  hasVoted: boolean;
}

export interface AlbumComment {
  id: string;
  albumId: string;
  authorUid?: string;
  author: string;
  text: string;
  rating: number | null;
  likes: number;
  likedBy: string[];
  createdAt: string;
}

export interface AlbumVoterRecord {
  voterUid: string;
  albumId: string;
  voterName: string;
  voterEmail: string;
  createdAt: string;
}

export interface AlbumTrack {
  id: string;
  trackNumber: number;
  discNumber: number;
  title: string;
  artist: string;
  durationMs: number;
  previewUrl: string | null;
}

export interface LeaderboardStats {
  totalVotes: number;
  totalAlbums: number;
  totalComments: number;
  activeConnections: number;
  leaderAlbumId: string | null;
}

export interface LeaderboardStatePayload {
  albums: Album[];
  comments: AlbumComment[];
  activeConnections: number;
  updatedAt: string;
}

export type ServerWsMessage =
  | {
      type: 'state:sync';
      payload: LeaderboardStatePayload;
    }
  | {
      type: 'presence:updated';
      payload: {
        activeConnections: number;
      };
    };
