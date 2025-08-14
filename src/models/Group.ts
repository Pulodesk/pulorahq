export interface Group {
  id?: string;
  name: string;
  currentMembers: number;
  maxMembers: number;
  tourMates: string[];
  region: string;
  createdAt: Date;
  createdBy: string;
  // Weekend getaway specific fields
  groupType?: 'weekend-getaway';
  groupNumber?: number; // 1 or 2 for monthly groups
  month?: string; // Format: "YYYY-MM" for tracking monthly groups
  isActive?: boolean; // Whether the group is still accepting members
}

export type NewGroup = Omit<Group, 'id' | 'createdAt'>; 