import type {
  ChatMessage,
  ChatResponse,
  Objective,
  ObjectiveInput,
  ObjectiveUpdate,
  ObsidianConnectionResult,
  ObsidianSettings
} from "./types";

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options?.headers ?? {})
    }
  });

  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new Error(payload?.error ?? `Request failed with ${response.status}`);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

export function fetchObjectives(): Promise<Objective[]> {
  return request<Objective[]>("/objectives");
}

export function createObjective(payload: ObjectiveInput): Promise<Objective> {
  return request<Objective>("/objectives", {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export function createObjectiveParent(
  id: string,
  payload: ObjectiveUpdate
): Promise<Objective> {
  return request<Objective>(`/objectives/${id}/parent`, {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export function updateObjective(id: string, payload: ObjectiveUpdate): Promise<Objective> {
  return request<Objective>(`/objectives/${id}`, {
    method: "PUT",
    body: JSON.stringify(payload)
  });
}

export function unlinkObjective(id: string): Promise<Objective> {
  return request<Objective>(`/objectives/${id}/unlink`, {
    method: "POST"
  });
}

export function reparentObjective(
  id: string,
  parentId: string
): Promise<Objective> {
  return request<Objective>(`/objectives/${id}/reparent`, {
    method: "POST",
    body: JSON.stringify({ parentId })
  });
}

export function deleteObjective(id: string): Promise<void> {
  return request<void>(`/objectives/${id}`, {
    method: "DELETE"
  });
}

export function sendChatMessage(
  messages: ChatMessage[],
  selectedObjectiveId?: string
): Promise<ChatResponse> {
  return request<ChatResponse>("/chat", {
    method: "POST",
    body: JSON.stringify({
      messages,
      selectedObjectiveId
    })
  });
}

export function fetchObsidianSettings(): Promise<ObsidianSettings> {
  return request<ObsidianSettings>("/settings/obsidian");
}

export function saveObsidianSettings(
  payload: ObsidianSettings
): Promise<ObsidianSettings> {
  return request<ObsidianSettings>("/settings/obsidian", {
    method: "PUT",
    body: JSON.stringify(payload)
  });
}

export function testObsidianSettings(): Promise<ObsidianConnectionResult> {
  return request<ObsidianConnectionResult>("/settings/obsidian/test", {
    method: "POST"
  });
}

export async function fetchHelpText(): Promise<string> {
  const response = await fetch("/help");
  if (!response.ok) {
    throw new Error(`Help request failed with ${response.status}`);
  }
  return response.text();
}
