// Contract of API.md § 47 (Imersão com IA).

export type ImmersionTarget = "WORKSPACE" | "FOLDER";

export type ImmersionStatus =
  | "INTERVIEWING"
  | "PROPOSING"
  | "PROPOSED"
  | "APPLYING"
  | "APPLIED"
  | "FAILED"
  | "ABANDONED"
  | "EXPIRED";

export interface ImmersionBrief {
  pains: string[];
  // Index into `pains` of the most costly pain (spec: mainPainIndex), or null.
  mainPainIndex: number | null;
  goals: string[];
  trackedInfo: string[];
  successMetrics: string[];
  team: string[];
  process: string[];
  understandingSummary: string | null;
}

export type ImmersionCoverage = Record<
  "pains" | "goals" | "trackedInfo" | "successMetrics" | "team" | "process",
  boolean
>;

export interface ImmersionMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  quickReplies: string[];
  createdAt: string;
}

export type ProposalStatusCategory = "TODO" | "IN_PROGRESS" | "DONE";

export interface ProposalDraft {
  guide: string | null;
  sections: { name: string; parentIndex: number | null; position: number }[];
  customFields: {
    name: string;
    type: "TEXT" | "NUMBER" | "DATE" | "SINGLE_SELECT" | "MULTI_SELECT" | "CHECKBOX";
    options?: string[];
  }[];
  statuses: { name: string; category: ProposalStatusCategory; color?: string }[];
  items: {
    title: string;
    description?: string;
    sectionIndex: number;
    parentItemIndex?: number;
    priority?: "LOW" | "MEDIUM" | "HIGH" | "URGENT";
    dueInDays?: number;
    isMilestone?: boolean;
    dependsOn?: number[];
    status?: ProposalStatusCategory;
    statusName?: string;
    customFieldValues?: Record<string, unknown>;
  }[];
}

export interface FolderProposal {
  kind: "FOLDER";
  name: string;
  purpose: string;
  addressesPains: number[];
  supportsGoals: number[];
  draft: ProposalDraft;
}

export interface WorkspaceProposal {
  kind: "WORKSPACE";
  workspaceName: string;
  welcomeGuide: { title: string; description: string };
  folders: {
    key: string;
    name: string;
    purpose: string;
    addressesPains: number[];
    supportsGoals: number[];
    draft: ProposalDraft;
  }[];
}

export type ImmersionProposal = FolderProposal | WorkspaceProposal;

export interface Immersion {
  id: string;
  target: ImmersionTarget;
  workspaceId: string | null;
  parentFolderId: string | null;
  status: ImmersionStatus;
  brief: ImmersionBrief;
  coverage: ImmersionCoverage;
  readyToPropose: boolean;
  messages: ImmersionMessage[];
  userTurns: number;
  maxUserTurns: number;
  proposalCount: number;
  maxProposals: number;
  proposal: ImmersionProposal | null;
  proposalVersion: number;
  progressDone: number;
  progressTotal: number;
  progressFolderNames: string[];
  instantiationId: string | null;
  applicationId: string | null;
  result: { workspaceId: string; folderIds: string[] } | null;
  errorCode: string | null;
  expiresAt: string;
}

export interface ImmersionSummary {
  id: string;
  target: ImmersionTarget;
  workspaceId: string | null;
  parentFolderId: string | null;
  status: ImmersionStatus;
  readyToPropose: boolean;
  lastActivityAt: string;
  expiresAt: string;
}

export interface SimilarTemplate {
  id: string;
  name: string;
  description: string;
  category: string;
  sectionNames: string[];
  statusNames: string[];
}

// SSE frames of the interview turn (API.md § 47, "Frames do SSE").
export interface ImmersionBriefFrame {
  type: "brief";
  coverage: ImmersionCoverage;
  readyToPropose: boolean;
  understandingSummary: string | null;
  mainPain: string | null;
}

export interface ImmersionTextFrame {
  type: "text";
  delta: string;
}

// The `done` frame, without its `type`.
export interface ImmersionTurnResult {
  message: ImmersionMessage;
  quickReplies: string[];
  userTurns: number;
}

export interface StartImmersionInput {
  target: ImmersionTarget;
  workspaceId?: string;
  parentFolderId?: string;
  language?: string;
  acceptNotice: true;
}

export interface ApplyImmersionInput {
  proposalVersion: number;
  proposal: ImmersionProposal;
  workspaceName?: string;
  folderName?: string;
  includeExampleItems: boolean;
  timezone?: string;
}
