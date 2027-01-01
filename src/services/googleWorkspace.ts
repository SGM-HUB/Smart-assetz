import {
  browserLocalPersistence,
  GoogleAuthProvider,
  onAuthStateChanged,
  setPersistence,
  signInWithPopup,
  User,
} from 'firebase/auth';
import { auth, googleProvider, WORKSPACE_SCOPES } from './firebase';

export { auth, googleProvider, WORKSPACE_SCOPES };

// Strictly in-memory OAuth access token (never stored in localStorage/sessionStorage)
let cachedAccessToken: string | null = null;

export interface WorkspaceDriveFile {
  id: string;
  name: string;
  mimeType: string;
  modifiedTime?: string;
  webViewLink?: string;
}

export interface WorkspaceCalendarEvent {
  id: string;
  summary: string;
  location?: string;
  description?: string;
  start: { dateTime?: string; date?: string };
  end: { dateTime?: string; date?: string };
  htmlLink?: string;
}

export const initWorkspaceAuth = (
  onAuthSuccess?: (user: User, token: string | null) => void,
  onSignedOut?: () => void
) => {
  return onAuthStateChanged(auth, (user: User | null) => {
    if (user) {
      onAuthSuccess?.(user, cachedAccessToken);
    } else {
      cachedAccessToken = null;
      onSignedOut?.();
    }
  });
};

export const setCachedWorkspaceToken = (token: string | null) => {
  cachedAccessToken = token;
};

export const googleSignIn = async (): Promise<{ user: User; accessToken: string | null }> => {
  await setPersistence(auth, browserLocalPersistence);
  const result = await signInWithPopup(auth, googleProvider);
  const credential = GoogleAuthProvider.credentialFromResult(result);
  cachedAccessToken = credential?.accessToken ?? null;
  return { user: result.user, accessToken: cachedAccessToken };
};

export const getWorkspaceAccessToken = (): string | null => {
  return cachedAccessToken;
};

export const googleSignOut = async () => {
  await auth.signOut();
  cachedAccessToken = null;
};

// ======================== GOOGLE CALENDAR API ========================
export async function listWorkspaceCalendarEvents(
  accessToken: string
): Promise<WorkspaceCalendarEvent[]> {
  const timeMin = new Date().toISOString();
  const res = await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/primary/events?timeMin=${encodeURIComponent(
      timeMin
    )}&maxResults=15&singleEvents=true&orderBy=startTime`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Calendar fetch failed (${res.status}): ${errText}`);
  }
  const data = await res.json();
  return data.items || [];
}

export async function createWorkspaceCalendarEvent(
  accessToken: string,
  payload: {
    summary: string;
    location: string;
    description: string;
    startIso: string;
    endIso: string;
  }
): Promise<WorkspaceCalendarEvent> {
  const res = await fetch(
    'https://www.googleapis.com/calendar/v3/calendars/primary/events',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        summary: payload.summary,
        location: payload.location,
        description: payload.description,
        start: { dateTime: payload.startIso, timeZone: 'Africa/Lagos' },
        end: { dateTime: payload.endIso, timeZone: 'Africa/Lagos' },
      }),
    }
  );
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Calendar event creation failed (${res.status}): ${errText}`);
  }
  return res.json();
}

export async function deleteWorkspaceCalendarEvent(
  accessToken: string,
  eventId: string
): Promise<void> {
  const res = await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(
      eventId
    )}`,
    {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (!res.ok && res.status !== 204) {
    throw new Error(`Failed to remove calendar event (${res.status})`);
  }
}

// ======================== GOOGLE DOCS API ========================
export async function createWorkspaceDocument(
  accessToken: string,
  title: string,
  bodyText: string
): Promise<{ documentId: string; title: string; url: string }> {
  const createRes = await fetch('https://docs.googleapis.com/v1/documents', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ title }),
  });

  if (!createRes.ok) {
    const errText = await createRes.text();
    throw new Error(`Failed to create Google Doc (${createRes.status}): ${errText}`);
  }

  const doc = await createRes.json();
  const documentId = doc.documentId as string;

  const updateRes = await fetch(
    `https://docs.googleapis.com/v1/documents/${encodeURIComponent(documentId)}:batchUpdate`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        requests: [
          {
            insertText: {
              location: { index: 1 },
              text: bodyText,
            },
          },
        ],
      }),
    }
  );

  if (!updateRes.ok) {
    const errText = await updateRes.text();
    throw new Error(`Failed to write content into Google Doc (${updateRes.status}): ${errText}`);
  }

  return {
    documentId,
    title: doc.title || title,
    url: `https://docs.google.com/document/d/${documentId}/edit`,
  };
}

// ======================== GOOGLE DRIVE API ========================
export async function listWorkspaceDriveFiles(
  accessToken: string
): Promise<WorkspaceDriveFile[]> {
  const res = await fetch(
    'https://www.googleapis.com/drive/v3/files?q=trashed%3Dfalse&pageSize=20&fields=files(id,name,mimeType,modifiedTime,webViewLink)&orderBy=modifiedTime%20desc',
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Drive file list failed (${res.status}): ${errText}`);
  }
  const data = await res.json();
  return data.files || [];
}

export async function saveDossierToGoogleDrive(
  accessToken: string,
  filename: string,
  content: string,
  mimeType = 'text/plain'
): Promise<WorkspaceDriveFile> {
  const boundary = 'smartassetz_drive_boundary_2026';
  const metadata = JSON.stringify({
    name: filename,
    mimeType,
  });

  const multipartBody =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${metadata}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: ${mimeType}; charset=UTF-8\r\n\r\n` +
    `${content}\r\n` +
    `--${boundary}--`;

  const res = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType,modifiedTime,webViewLink',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body: multipartBody,
    }
  );

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Google Drive upload failed (${res.status}): ${errText}`);
  }

  return res.json();
}

export async function deleteWorkspaceDriveFile(
  accessToken: string,
  fileId: string
): Promise<void> {
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}`,
    {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (!res.ok && res.status !== 204) {
    throw new Error(`Failed to delete Drive file (${res.status})`);
  }
}
