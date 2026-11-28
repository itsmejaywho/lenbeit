"use client";

import { createContext, useContext, useState, type Dispatch, type ReactNode, type SetStateAction } from "react";
import { adminSubmissions, type Submission } from "../../lib/admin-placeholder";

const AdminQueueContext = createContext<{
  submissions: Submission[];
  setSubmissions: Dispatch<SetStateAction<Submission[]>>;
} | null>(null);

export function AdminQueueProvider({ children }: { children: ReactNode }) {
  const [submissions, setSubmissions] = useState(adminSubmissions);
  return <AdminQueueContext.Provider value={{ submissions, setSubmissions }}>{children}</AdminQueueContext.Provider>;
}

export function useAdminQueue() {
  const queue = useContext(AdminQueueContext);
  if (!queue) throw new Error("useAdminQueue must be used inside AdminQueueProvider.");
  return queue;
}
