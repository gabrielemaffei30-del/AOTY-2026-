import { useCallback, useEffect, useRef, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../firebase';
import type {
  Album,
  AlbumComment,
  AlbumVoterRecord,
  ServerWsMessage,
} from '../types/album';
import { MAX_VOTES_PER_USER } from '../utils/ranking';

const ADMIN_BOOTSTRAP_EMAIL = 'gabrielemaffei30@gmail.com';
const AUTHOR_NAME_KEY = 'albo2026_author_name';

export interface VerifiedAlbumPreview {
  catalogId: string;
  title: string;
  artist: string;
  year: number;
  tracksCount: number;
  label: string;
  coverUrl: string;
}

export function getSavedAuthorName(): string {
  try {
    return window.localStorage.getItem(AUTHOR_NAME_KEY) ?? '';
  } catch {
    return '';
  }
}

export function saveAuthorName(name: string): void {
  try {
    window.localStorage.setItem(AUTHOR_NAME_KEY, name.trim());
  } catch {
    // Ignore storage failures in restricted contexts
  }
}

function toIsoTimestamp(value: unknown): string {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (typeof value === 'string' && value.length > 0) {
    return value;
  }
  return new Date().toISOString();
}

function pickAccentAndMotif(index: number): {
  coverAccent: string;
  coverMotif: Album['coverMotif'];
} {
  const palette = ['#3B82F6', '#06B6D4', '#F43F5E', '#F59E0B', '#10B981'];
  const motifs: Album['coverMotif'][] = ['vinyl', 'arch', 'grid', 'wave'];
  return {
    coverAccent: palette[index % palette.length],
    coverMotif: motifs[index % motifs.length],
  };
}

function isQuotaError(error: unknown): boolean {
  const msg = error instanceof Error ? error.message.toLowerCase() : '';
  return msg.includes('quota exceeded') || msg.includes('resource-exhausted');
}

export function useRealtimeLeaderboard() {
  const [user, setUser] = useState<User | null>(null);
  const [isAuthReady, setIsAuthReady] = useState<boolean>(false);
  const [isAdmin, setIsAdmin] = useState<boolean>(false);

  const [rawAlbums, setRawAlbums] = useState<Omit<Album, 'voterIds'>[]>([]);
  const [rawComments, setRawComments] = useState<Omit<AlbumComment, 'likedBy'>[]>([]);
  const [votedAlbumIds, setVotedAlbumIds] = useState<string[]>([]);
  const [hasUserVoteDoc, setHasUserVoteDoc] = useState<boolean>(false);
  const [likedCommentIds, setLikedCommentIds] = useState<string[]>([]);
  const [hasUserLikesDoc, setHasUserLikesDoc] = useState<boolean>(false);

  const [activeConnections, setActiveConnections] = useState<number>(1);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [voteFeedback, setVoteFeedback] = useState<string | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const feedbackTimerRef = useRef<number | null>(null);

  const showTransientFeedback = useCallback((message: string) => {
    setVoteFeedback(message);
    if (feedbackTimerRef.current !== null) {
      window.clearTimeout(feedbackTimerRef.current);
    }
    feedbackTimerRef.current = window.setTimeout(() => {
      setVoteFeedback(null);
    }, 4500);
  }, []);

  // Track Firebase Auth state and resolve admin privilege
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (!nextUser) {
        setIsAdmin(false);
        setVotedAlbumIds([]);
        setHasUserVoteDoc(false);
        setLikedCommentIds([]);
        setHasUserLikesDoc(false);
        setIsAuthReady(true);
        return;
      }

      const isBootstrappedEmail =
        nextUser.email?.toLowerCase() === ADMIN_BOOTSTRAP_EMAIL && nextUser.emailVerified;

      if (isBootstrappedEmail) {
        setIsAdmin(true);
        setIsAuthReady(true);
        return;
      }

      try {
        const adminSnap = await getDoc(doc(db, 'admins', nextUser.uid));
        setIsAdmin(adminSnap.exists());
      } catch {
        setIsAdmin(false);
      } finally {
        setIsAuthReady(true);
      }
    });

    return () => unsubscribe();
  }, []);

  // Public real-time Firestore listeners once auth readiness resolves
  useEffect(() => {
    if (!isAuthReady) return;

    const albumsQuery = query(collection(db, 'albums'), where('isPublished', '==', true));
    const unsubAlbums = onSnapshot(
      albumsQuery,
      (snapshot) => {
        const next: Omit<Album, 'voterIds'>[] = snapshot.docs.map((docSnap) => {
          const data = docSnap.data();
          return {
            id: docSnap.id,
            title: String(data.title ?? ''),
            artist: String(data.artist ?? ''),
            label: String(data.label ?? 'Catalogo Ufficiale'),
            year: typeof data.year === 'number' ? data.year : 2026,
            tracksCount: typeof data.tracksCount === 'number' ? data.tracksCount : 10,
            duration: String(data.duration ?? '40:00'),
            coverUrl: typeof data.coverUrl === 'string' && data.coverUrl ? data.coverUrl : undefined,
            verifiedCatalogId:
              typeof data.verifiedCatalogId === 'string' ? data.verifiedCatalogId : undefined,
            coverAccent: String(data.coverAccent ?? '#3B82F6'),
            coverMotif:
              data.coverMotif === 'arch' ||
              data.coverMotif === 'grid' ||
              data.coverMotif === 'wave'
                ? data.coverMotif
                : 'vinyl',
            description: String(data.description ?? ''),
            votes: typeof data.votesCount === 'number' ? Math.max(0, data.votesCount) : 0,
            createdAt: toIsoTimestamp(data.createdAt),
          };
        });
        setRawAlbums(next);
        setIsLoading(false);
        setLoadError(null);
      },
      (error) => {
        setIsLoading(false);
        if (isQuotaError(error)) {
          setLoadError('Quota giornaliera di lettura Firestore esaurita. Riprova domani.');
          return;
        }
        handleFirestoreError(error, OperationType.LIST, 'albums');
      }
    );

    const commentsQuery = query(collection(db, 'comments'), where('isPublic', '==', true));
    const unsubComments = onSnapshot(
      commentsQuery,
      (snapshot) => {
        const next: Omit<AlbumComment, 'likedBy'>[] = snapshot.docs
          .map((docSnap) => {
            const data = docSnap.data();
            return {
              id: docSnap.id,
              albumId: String(data.albumId ?? ''),
              authorUid: typeof data.authorUid === 'string' ? data.authorUid : undefined,
              author: String(data.author ?? 'Ascoltatore'),
              text: String(data.text ?? ''),
              rating: typeof data.rating === 'number' ? data.rating : null,
              likes: typeof data.likesCount === 'number' ? Math.max(0, data.likesCount) : 0,
              createdAt: toIsoTimestamp(data.createdAt),
            };
          })
          .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        setRawComments(next);
      },
      (error) => {
        if (isQuotaError(error)) {
          showTransientFeedback('Quota giornaliera Firestore raggiunta. Riprova domani.');
          return;
        }
        handleFirestoreError(error, OperationType.LIST, 'comments');
      }
    );

    return () => {
      unsubAlbums();
      unsubComments();
    };
  }, [isAuthReady, showTransientFeedback]);

  // Private per-user vote quota & comment likes listeners (only when authenticated & verified)
  useEffect(() => {
    if (!isAuthReady || !user || !user.emailVerified) return;

    const votesDocRef = doc(db, 'userVotes', user.uid);
    const unsubUserVotes = onSnapshot(
      votesDocRef,
      (snap) => {
        if (!snap.exists()) {
          setHasUserVoteDoc(false);
          setVotedAlbumIds([]);
          return;
        }
        setHasUserVoteDoc(true);
        const list = snap.data().votedAlbumIds;
        setVotedAlbumIds(Array.isArray(list) ? list.map(String) : []);
      },
      (error) => {
        if (isQuotaError(error)) return;
        handleFirestoreError(error, OperationType.GET, `userVotes/${user.uid}`);
      }
    );

    const likesDocRef = doc(db, 'userLikes', user.uid);
    const unsubUserLikes = onSnapshot(
      likesDocRef,
      (snap) => {
        if (!snap.exists()) {
          setHasUserLikesDoc(false);
          setLikedCommentIds([]);
          return;
        }
        setHasUserLikesDoc(true);
        const list = snap.data().likedCommentIds;
        setLikedCommentIds(Array.isArray(list) ? list.map(String) : []);
      },
      (error) => {
        if (isQuotaError(error)) return;
        handleFirestoreError(error, OperationType.GET, `userLikes/${user.uid}`);
      }
    );

    return () => {
      unsubUserVotes();
      unsubUserLikes();
    };
  }, [isAuthReady, user]);

  // Live listener presence WebSocket
  useEffect(() => {
    let unmounted = false;
    let attempt = 0;

    const connect = () => {
      if (unmounted) return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${window.location.host}/ws`;
      const socket = new WebSocket(wsUrl);
      wsRef.current = socket;

      socket.addEventListener('open', () => {
        if (unmounted) return;
        attempt = 0;
      });

      socket.addEventListener('message', (event) => {
        if (unmounted) return;
        try {
          const message = JSON.parse(String(event.data)) as ServerWsMessage;
          if (message.type === 'presence:updated') {
            setActiveConnections(message.payload.activeConnections);
          }
        } catch {
          // Ignore malformed frame
        }
      });

      socket.addEventListener('close', () => {
        if (unmounted) return;
        const delayMs = Math.min(8000, 1000 * Math.pow(1.5, attempt));
        attempt += 1;
        reconnectTimerRef.current = window.setTimeout(connect, delayMs);
      });

      socket.addEventListener('error', () => {
        socket.close();
      });
    };

    connect();

    return () => {
      unmounted = true;
      if (reconnectTimerRef.current !== null) {
        window.clearTimeout(reconnectTimerRef.current);
      }
      if (feedbackTimerRef.current !== null) {
        window.clearTimeout(feedbackTimerRef.current);
      }
      wsRef.current?.close();
    };
  }, []);

  const signInWithGoogle = useCallback(async (): Promise<User | null> => {
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      setVoteFeedback(null);
      return cred.user;
    } catch (error) {
      const code =
        typeof error === 'object' && error !== null && 'code' in error
          ? String((error as { code?: unknown }).code)
          : '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        return null;
      }
      showTransientFeedback('Accesso Google non completato. Riprova tra un istante.');
      return null;
    }
  }, [showTransientFeedback]);

  const signOutUser = useCallback(async () => {
    try {
      await signOut(auth);
      setVoteFeedback(null);
    } catch {
      showTransientFeedback('Errore durante la disconnessione.');
    }
  }, [showTransientFeedback]);

  const voterId = user?.uid ?? '';

  const albums: Album[] = rawAlbums.map((alb) => ({
    ...alb,
    voterIds: voterId && votedAlbumIds.includes(alb.id) ? [voterId] : [],
  }));

  const comments: AlbumComment[] = rawComments.map((cmt) => ({
    ...cmt,
    likedBy: voterId && likedCommentIds.includes(cmt.id) ? [voterId] : [],
  }));

  const toggleVote = useCallback(
    async (albumId: string): Promise<boolean> => {
      if (!user) {
        const signedUser = await signInWithGoogle();
        if (!signedUser) {
          showTransientFeedback('Accedi con Google per esprimere fino a 3 preferenze.');
        }
        return false;
      }

      if (!user.emailVerified) {
        showTransientFeedback('Verifica la tua email Google prima di votare.');
        return false;
      }

      const targetAlbum = rawAlbums.find((a) => a.id === albumId);
      if (!targetAlbum) {
        showTransientFeedback('Album non trovato.');
        return false;
      }

      const activeSet = new Set(rawAlbums.map((a) => a.id));
      const cleanActiveVotedIds = votedAlbumIds.filter((id) => activeSet.has(id));
      const alreadyVoted = cleanActiveVotedIds.includes(albumId);

      if (!alreadyVoted && cleanActiveVotedIds.length >= MAX_VOTES_PER_USER) {
        showTransientFeedback(
          `Hai già espresso il massimo di ${MAX_VOTES_PER_USER} voti. Rimuovi un voto per cambiare scelta.`
        );
        return false;
      }

      try {
        // Prune stale deleted album IDs first if quota list had removed entries
        if (hasUserVoteDoc && cleanActiveVotedIds.length < votedAlbumIds.length) {
          await updateDoc(doc(db, 'userVotes', user.uid), {
            votedAlbumIds: cleanActiveVotedIds,
            updatedAt: serverTimestamp(),
          });
        }

        const batch = writeBatch(db);
        const voteRef = doc(db, 'albums', albumId, 'votes', user.uid);
        const albumRef = doc(db, 'albums', albumId);
        const quotaRef = doc(db, 'userVotes', user.uid);

        if (!alreadyVoted) {
          const voterEmail = (user.email ?? '').slice(0, 160);
          if (voterEmail.length < 3) {
            showTransientFeedback('Account Google privo di indirizzo email verificato.');
            return false;
          }
          const voterName = (
            user.displayName?.trim() ||
            voterEmail.split('@')[0] ||
            'Utente'
          ).slice(0, 80);

          const nextVotedIds = [...cleanActiveVotedIds, albumId];
          batch.set(voteRef, {
            voterUid: user.uid,
            albumId,
            voterName,
            voterEmail,
            createdAt: serverTimestamp(),
          });
          batch.update(albumRef, {
            votesCount: targetAlbum.votes + 1,
            updatedAt: serverTimestamp(),
          });
          if (hasUserVoteDoc) {
            batch.update(quotaRef, {
              votedAlbumIds: nextVotedIds,
              updatedAt: serverTimestamp(),
            });
          } else {
            batch.set(quotaRef, {
              uid: user.uid,
              votedAlbumIds: nextVotedIds,
              updatedAt: serverTimestamp(),
            });
          }
        } else {
          const nextVotedIds = cleanActiveVotedIds.filter((id) => id !== albumId);
          batch.delete(voteRef);
          batch.update(albumRef, {
            votesCount: Math.max(0, targetAlbum.votes - 1),
            updatedAt: serverTimestamp(),
          });
          batch.update(quotaRef, {
            votedAlbumIds: nextVotedIds,
            updatedAt: serverTimestamp(),
          });
        }

        await batch.commit();
        setVoteFeedback(null);
        return true;
      } catch (error) {
        if (isQuotaError(error)) {
          showTransientFeedback('Quota giornaliera Firestore raggiunta. Riprova domani.');
          return false;
        }
        handleFirestoreError(error, OperationType.WRITE, `albums/${albumId}/votes/${user.uid}`);
      }
    },
    [user, rawAlbums, votedAlbumIds, hasUserVoteDoc, signInWithGoogle, showTransientFeedback]
  );

  const submitComment = useCallback(
    async (input: {
      albumId: string;
      author: string;
      text: string;
      rating: number | null;
    }): Promise<{ ok: boolean; error?: string }> => {
      if (!user) {
        return {
          ok: false,
          error: 'Accedi con Google per pubblicare un commento.',
        };
      }
      if (!user.emailVerified) {
        return {
          ok: false,
          error: 'Verifica il tuo indirizzo email Google prima di commentare.',
        };
      }

      const commentId = `cmt-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      try {
        await setDoc(doc(db, 'comments', commentId), {
          albumId: input.albumId,
          authorUid: user.uid,
          author: input.author.trim().slice(0, 40),
          text: input.text.trim().slice(0, 400),
          rating: input.rating,
          likesCount: 0,
          isPublic: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        saveAuthorName(input.author);
        return { ok: true };
      } catch (error) {
        if (isQuotaError(error)) {
          return {
            ok: false,
            error: 'Quota giornaliera Firestore raggiunta. Riprova domani.',
          };
        }
        handleFirestoreError(error, OperationType.CREATE, `comments/${commentId}`);
      }
    },
    [user]
  );

  const toggleCommentLike = useCallback(
    async (commentId: string) => {
      if (!user) {
        await signInWithGoogle();
        return;
      }
      if (!user.emailVerified) return;

      const targetComment = rawComments.find((c) => c.id === commentId);
      if (!targetComment) return;

      const hasLiked = likedCommentIds.includes(commentId);
      const nextLikedIds = hasLiked
        ? likedCommentIds.filter((id) => id !== commentId)
        : [...likedCommentIds, commentId].slice(-200);

      try {
        const batch = writeBatch(db);
        const likeRef = doc(db, 'comments', commentId, 'likes', user.uid);
        const commentRef = doc(db, 'comments', commentId);
        const userLikesRef = doc(db, 'userLikes', user.uid);

        if (hasLiked) {
          batch.delete(likeRef);
          batch.update(commentRef, {
            likesCount: Math.max(0, targetComment.likes - 1),
            updatedAt: serverTimestamp(),
          });
        } else {
          batch.set(likeRef, {
            likerUid: user.uid,
            commentId,
            createdAt: serverTimestamp(),
          });
          batch.update(commentRef, {
            likesCount: targetComment.likes + 1,
            updatedAt: serverTimestamp(),
          });
        }

        if (hasUserLikesDoc) {
          batch.update(userLikesRef, {
            likedCommentIds: nextLikedIds,
            updatedAt: serverTimestamp(),
          });
        } else {
          batch.set(userLikesRef, {
            uid: user.uid,
            likedCommentIds: nextLikedIds,
            updatedAt: serverTimestamp(),
          });
        }

        await batch.commit();
      } catch (error) {
        if (isQuotaError(error)) {
          showTransientFeedback('Quota giornaliera Firestore raggiunta.');
          return;
        }
        handleFirestoreError(error, OperationType.WRITE, `comments/${commentId}/likes/${user.uid}`);
      }
    },
    [user, rawComments, likedCommentIds, hasUserLikesDoc, signInWithGoogle, showTransientFeedback]
  );

  const verifyAlbum = useCallback(
    async (input: { title: string; artist: string }): Promise<{
      verified: boolean;
      match?: VerifiedAlbumPreview;
      error?: string;
    }> => {
      try {
        const res = await fetch('/api/albums/verify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(input),
        });
        const data = (await res.json()) as {
          verified?: boolean;
          match?: VerifiedAlbumPreview;
          error?: string;
        };

        if (!res.ok || !data.verified || !data.match) {
          return {
            verified: false,
            error: data.error || 'Album non trovato nei cataloghi ufficiali.',
          };
        }

        return { verified: true, match: data.match };
      } catch {
        return {
          verified: false,
          error: 'Impossibile contattare il servizio di verifica.',
        };
      }
    },
    []
  );

  const nominateAlbum = useCallback(
    async (input: {
      title: string;
      artist: string;
      label: string;
      tracksCount: number;
      duration: string;
      description: string;
    }): Promise<{ ok: boolean; album?: Album; error?: string }> => {
      if (!user || !isAdmin) {
        return {
          ok: false,
          error: 'Solo l’amministratore può pubblicare album in classifica.',
        };
      }

      const verifyRes = await verifyAlbum({ title: input.title, artist: input.artist });
      if (!verifyRes.verified || !verifyRes.match) {
        return {
          ok: false,
          error:
            verifyRes.error ||
            'Album non trovato nei cataloghi musicali ufficiali.',
        };
      }

      const match = verifyRes.match;
      const duplicate = rawAlbums.some(
        (a) =>
          a.verifiedCatalogId === match.catalogId ||
          (a.title.toLowerCase() === match.title.toLowerCase() &&
            a.artist.toLowerCase() === match.artist.toLowerCase())
      );
      if (duplicate) {
        return {
          ok: false,
          error: 'Questo album è già presente nella classifica.',
        };
      }

      const style = pickAccentAndMotif(rawAlbums.length);
      const albumId = `alb-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const resolvedLabel =
        input.label.trim() && input.label.trim() !== 'Catalogo Ufficiale'
          ? input.label.trim().slice(0, 50)
          : match.label.slice(0, 50);
      const resolvedDescription = input.description.trim()
        ? input.description.trim().slice(0, 220)
        : `${match.artist} · ${match.year} · ${match.tracksCount} tracce`.slice(0, 220);

      try {
        await setDoc(doc(db, 'albums', albumId), {
          title: match.title.slice(0, 80),
          artist: match.artist.slice(0, 70),
          label: resolvedLabel || 'Catalogo Ufficiale',
          year: match.year,
          tracksCount: Math.max(1, Math.min(40, match.tracksCount)),
          duration: (input.duration || '40:00').slice(0, 16),
          coverUrl: match.coverUrl.slice(0, 512),
          verifiedCatalogId: match.catalogId.slice(0, 128),
          coverAccent: style.coverAccent,
          coverMotif: style.coverMotif,
          description: resolvedDescription,
          votesCount: 0,
          isPublished: true,
          createdByUid: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        return {
          ok: true,
          album: {
            id: albumId,
            title: match.title,
            artist: match.artist,
            label: resolvedLabel || 'Catalogo Ufficiale',
            year: match.year,
            tracksCount: match.tracksCount,
            duration: input.duration || '40:00',
            coverUrl: match.coverUrl || undefined,
            verifiedCatalogId: match.catalogId,
            coverAccent: style.coverAccent,
            coverMotif: style.coverMotif,
            description: resolvedDescription,
            votes: 0,
            voterIds: [],
            createdAt: new Date().toISOString(),
          },
        };
      } catch (error) {
        if (isQuotaError(error)) {
          return {
            ok: false,
            error: 'Quota giornaliera Firestore raggiunta. Riprova domani.',
          };
        }
        handleFirestoreError(error, OperationType.CREATE, `albums/${albumId}`);
      }
    },
    [user, isAdmin, rawAlbums, verifyAlbum]
  );

  const deleteAlbum = useCallback(
    async (albumId: string): Promise<{ ok: boolean; error?: string }> => {
      if (!user || !isAdmin) {
        return { ok: false, error: 'Accesso amministratore richiesto.' };
      }

      const isBootstrappedEmail =
        user.email?.toLowerCase() === ADMIN_BOOTSTRAP_EMAIL && user.emailVerified;

      try {
        const refsToDelete = new Map<string, ReturnType<typeof doc>>();

        for (const comment of rawComments) {
          if (comment.albumId === albumId) {
            const ref = doc(db, 'comments', comment.id);
            refsToDelete.set(ref.path, ref);
          }
        }

        if (isBootstrappedEmail) {
          const [relatedComments, relatedVotes] = await Promise.all([
            getDocs(query(collection(db, 'comments'), where('albumId', '==', albumId))),
            getDocs(
              query(collection(db, 'albums', albumId, 'votes'), where('albumId', '==', albumId))
            ),
          ]);
          for (const commentSnap of relatedComments.docs) {
            refsToDelete.set(commentSnap.ref.path, commentSnap.ref);
          }
          for (const voteSnap of relatedVotes.docs) {
            refsToDelete.set(voteSnap.ref.path, voteSnap.ref);
          }
        }

        const albumRef = doc(db, 'albums', albumId);
        const allRefs = [...refsToDelete.values(), albumRef];

        for (let i = 0; i < allRefs.length; i += 450) {
          const chunk = allRefs.slice(i, i + 450);
          const batch = writeBatch(db);
          for (const ref of chunk) {
            batch.delete(ref);
          }
          await batch.commit();
        }

        return { ok: true };
      } catch (error) {
        if (isQuotaError(error)) {
          showTransientFeedback('Quota giornaliera Firestore raggiunta.');
          return { ok: false, error: 'Quota giornaliera raggiunta.' };
        }
        handleFirestoreError(error, OperationType.DELETE, `albums/${albumId}`);
      }
    },
    [user, isAdmin, rawComments, showTransientFeedback]
  );

  const subscribeAlbumVoters = useCallback(
    (
      albumId: string,
      onUpdate: (voters: AlbumVoterRecord[]) => void,
      onError?: (message: string) => void
    ): (() => void) => {
      if (!user || !isAdmin || !albumId) {
        onUpdate([]);
        return () => {};
      }

      const votesQuery = query(
        collection(db, 'albums', albumId, 'votes'),
        where('albumId', '==', albumId)
      );

      return onSnapshot(
        votesQuery,
        (snapshot) => {
          const next: AlbumVoterRecord[] = snapshot.docs
            .map((docSnap) => {
              const data = docSnap.data();
              return {
                voterUid: String(data.voterUid ?? docSnap.id),
                albumId: String(data.albumId ?? albumId),
                voterName: String(data.voterName ?? 'Utente Google'),
                voterEmail: String(data.voterEmail ?? ''),
                createdAt: toIsoTimestamp(data.createdAt),
              };
            })
            .sort(
              (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
            );
          onUpdate(next);
        },
        (error) => {
          if (isQuotaError(error)) {
            onError?.('Quota giornaliera Firestore raggiunta.');
            return;
          }
          handleFirestoreError(error, OperationType.LIST, `albums/${albumId}/votes`);
        }
      );
    },
    [user, isAdmin]
  );

  const removeVoterVote = useCallback(
    async (albumId: string, voterUid: string): Promise<{ ok: boolean; error?: string }> => {
      if (!user || !isAdmin) {
        return { ok: false, error: 'Accesso amministratore richiesto.' };
      }

      try {
        const albumRef = doc(db, 'albums', albumId);
        const albumSnap = await getDoc(albumRef);
        if (!albumSnap.exists()) {
          return { ok: false, error: 'Album non trovato.' };
        }

        const currentVotes =
          typeof albumSnap.data().votesCount === 'number'
            ? Math.max(0, albumSnap.data().votesCount)
            : 0;

        const batch = writeBatch(db);
        batch.delete(doc(db, 'albums', albumId, 'votes', voterUid));
        batch.update(albumRef, {
          votesCount: Math.max(0, currentVotes - 1),
          updatedAt: serverTimestamp(),
        });

        const quotaRef = doc(db, 'userVotes', voterUid);
        const quotaSnap = await getDoc(quotaRef);
        if (quotaSnap.exists()) {
          const rawList = quotaSnap.data().votedAlbumIds;
          const existingList: string[] = Array.isArray(rawList)
            ? rawList.map((item: unknown) => String(item))
            : [];
          if (existingList.includes(albumId)) {
            batch.update(quotaRef, {
              votedAlbumIds: existingList.filter((id) => id !== albumId),
              updatedAt: serverTimestamp(),
            });
          }
        }

        await batch.commit();
        return { ok: true };
      } catch (error) {
        if (isQuotaError(error)) {
          showTransientFeedback('Quota giornaliera Firestore raggiunta.');
          return { ok: false, error: 'Quota giornaliera raggiunta.' };
        }
        handleFirestoreError(error, OperationType.DELETE, `albums/${albumId}/votes/${voterUid}`);
      }
    },
    [user, isAdmin, showTransientFeedback]
  );

  const deleteComment = useCallback(
    async (commentId: string): Promise<{ ok: boolean; error?: string }> => {
      if (!user || !isAdmin) {
        return { ok: false, error: 'Solo l’amministratore può moderare questo commento.' };
      }

      try {
        await deleteDoc(doc(db, 'comments', commentId));
        return { ok: true };
      } catch (error) {
        if (isQuotaError(error)) {
          showTransientFeedback('Quota giornaliera Firestore raggiunta.');
          return { ok: false, error: 'Quota giornaliera raggiunta.' };
        }
        handleFirestoreError(error, OperationType.DELETE, `comments/${commentId}`);
      }
    },
    [user, isAdmin, showTransientFeedback]
  );

  const updateAlbumDetails = useCallback(
    async (
      albumId: string,
      input: { label: string; description: string }
    ): Promise<{ ok: boolean; error?: string }> => {
      if (!user || !isAdmin) {
        return { ok: false, error: 'Accesso amministratore richiesto.' };
      }

      const cleanLabel = (input.label.trim() || 'Catalogo Ufficiale').slice(0, 50);
      const cleanDescription = input.description.trim().slice(0, 220);

      try {
        await updateDoc(doc(db, 'albums', albumId), {
          label: cleanLabel,
          description: cleanDescription,
          updatedAt: serverTimestamp(),
        });
        return { ok: true };
      } catch (error) {
        if (isQuotaError(error)) {
          showTransientFeedback('Quota giornaliera Firestore raggiunta.');
          return { ok: false, error: 'Quota giornaliera raggiunta.' };
        }
        handleFirestoreError(error, OperationType.UPDATE, `albums/${albumId}`);
      }
    },
    [user, isAdmin, showTransientFeedback]
  );

  const retryLoad = useCallback(() => {
    window.location.reload();
  }, []);

  return {
    user,
    isAuthReady,
    voterId,
    albums,
    comments,
    activeConnections,
    isLoading,
    loadError,
    voteFeedback,
    isAdmin,
    signInWithGoogle,
    signOutUser,
    retryLoad,
    toggleVote,
    submitComment,
    toggleCommentLike,
    verifyAlbum,
    nominateAlbum,
    deleteAlbum,
    subscribeAlbumVoters,
    removeVoterVote,
    deleteComment,
    updateAlbumDetails,
  };
}
