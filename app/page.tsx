"use client";
/* eslint-disable @next/next/no-img-element */

import { DragEvent, FormEvent, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";

type Role = "superadmin" | "leader" | "member";
type BoardStatus = "task" | "todo" | "done";

type User = {
  id: number;
  email: string;
  password: string;
  role: Role;
};

type WorkspaceNote = {
  id: number;
  authorId: number;
  content: string;
  createdAt: string;
};

type Workspace = {
  id: number;
  name: string;
  leaderId: number;
  memberIds: number[];
  notes: WorkspaceNote[];
};

type Task = {
  id: number;
  workspaceId: number;
  title: string;
  detail: string;
  imageUrl: string;
  status: BoardStatus;
  creatorId: number;
  todoNote: string;
  todoAssigneeIds: number[];
  todoAssigneeId: number | null;
  workTime: string;
  doneChecked: boolean;
  reviewNote: string;
};

const initialUsers: User[] = [
  { id: 1, email: "admin@gmail.com", password: "abc123def", role: "superadmin" },
];

const initialWorkspaces: Workspace[] = [];
const initialTasks: Task[] = [];

const storageKeys = {
  users: "taskflow-users-v2",
  workspaces: "taskflow-workspaces-v2",
  tasks: "taskflow-tasks-v2",
  sessionUserId: "taskflow-session-user-id-v2",
};

function readStoredList<T>(key: string, fallback: T[]): T[] {
  if (typeof window === "undefined") {
    return fallback;
  }
  const raw = localStorage.getItem(key);
  if (!raw) {
    return fallback;
  }
  try {
    return JSON.parse(raw) as T[];
  } catch {
    return fallback;
  }
}

function readStoredNumber(key: string): number | null {
  if (typeof window === "undefined") {
    return null;
  }
  const raw = localStorage.getItem(key);
  if (!raw) {
    return null;
  }
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : null;
}

function normalizeStoredTask(rawTask: Partial<Task> & { [key: string]: unknown }): Task {
  const single = typeof rawTask.todoAssigneeId === "number" ? rawTask.todoAssigneeId : null;
  const many = Array.isArray(rawTask.todoAssigneeIds)
    ? rawTask.todoAssigneeIds.filter((id): id is number => typeof id === "number")
    : [];

  const assigneeIds = many.length > 0 ? many : single ? [single] : [];

  return {
    id: Number(rawTask.id ?? Date.now()),
    workspaceId: Number(rawTask.workspaceId ?? 0),
    title: String(rawTask.title ?? ""),
    detail: String(rawTask.detail ?? ""),
    imageUrl: String(rawTask.imageUrl ?? ""),
    status: (rawTask.status as BoardStatus) ?? "task",
    creatorId: Number(rawTask.creatorId ?? 0),
    todoNote: String(rawTask.todoNote ?? ""),
    todoAssigneeIds: assigneeIds,
    todoAssigneeId: assigneeIds[0] ?? null,
    workTime: String(rawTask.workTime ?? "Vô hạn"),
    doneChecked: Boolean(rawTask.doneChecked),
    reviewNote: String(rawTask.reviewNote ?? ""),
  };
}

export default function Home() {
  const isHydrated = useSyncExternalStore(
    () => () => undefined,
    () => true,
    () => false,
  );
  const [users, setUsers] = useState<User[]>(() => readStoredList(storageKeys.users, initialUsers));
  const [workspaces, setWorkspaces] = useState<Workspace[]>(() =>
    readStoredList(storageKeys.workspaces, initialWorkspaces),
  );
  const [tasks, setTasks] = useState<Task[]>(() =>
    readStoredList<Partial<Task> & { [key: string]: unknown }>(storageKeys.tasks, initialTasks).map(
      normalizeStoredTask,
    ),
  );

  const [sessionUserId, setSessionUserId] = useState<number | null>(() =>
    readStoredNumber(storageKeys.sessionUserId),
  );
  const currentUser = users.find((item) => item.id === sessionUserId) ?? null;

  const [loginEmail, setLoginEmail] = useState("admin@gmail.com");
  const [loginPassword, setLoginPassword] = useState("abc123def");
  const [loginError, setLoginError] = useState("");

  const [newAccountEmail, setNewAccountEmail] = useState("");
  const [newAccountPassword, setNewAccountPassword] = useState("");
  const [newAccountRole, setNewAccountRole] = useState<Role>("leader");
  const [accountMessage, setAccountMessage] = useState("");
  const [superadminCurrentPassword, setSuperadminCurrentPassword] = useState("");
  const [superadminNewPassword, setSuperadminNewPassword] = useState("");
  const [superadminConfirmPassword, setSuperadminConfirmPassword] = useState("");
  const [accountManageMessage, setAccountManageMessage] = useState("");
  const [userPasswordDrafts, setUserPasswordDrafts] = useState<Record<number, string>>({});

  const [workspaceName, setWorkspaceName] = useState("");
  const [selectedWorkspaceId, setSelectedWorkspaceId] = useState<number | null>(null);
  const [showAddMemberPopover, setShowAddMemberPopover] = useState(false);
  const [addMemberDraftIds, setAddMemberDraftIds] = useState<number[]>([]);
  const [leaderTab, setLeaderTab] = useState<"workspace" | "workspace-manage" | "member-manage">("workspace");
  const [showCreateWorkspaceModal, setShowCreateWorkspaceModal] = useState(false);
  const [showEditWorkspaceModal, setShowEditWorkspaceModal] = useState(false);
  const [modalWorkspaceId, setModalWorkspaceId] = useState<number | null>(null);
  const [modalWorkspaceName, setModalWorkspaceName] = useState("");
  const [modalWorkspaceMemberIds, setModalWorkspaceMemberIds] = useState<number[]>([]);
  const [detailWorkspaceId, setDetailWorkspaceId] = useState<number | null>(null);
  const [showCreateMemberModal, setShowCreateMemberModal] = useState(false);

  const [newTaskTitle, setNewTaskTitle] = useState("");
  const [newTaskDetail, setNewTaskDetail] = useState("");
  const [newTaskImageUrl, setNewTaskImageUrl] = useState("");
  const [showTaskModal, setShowTaskModal] = useState(false);
  const [noteEditorTaskId, setNoteEditorTaskId] = useState<number | null>(null);
  const [noteDraft, setNoteDraft] = useState("");
  const [byPopoverTaskId, setByPopoverTaskId] = useState<number | null>(null);
  const [byDraftIds, setByDraftIds] = useState<number[]>([]);
  const byPopoverRef = useRef<HTMLDivElement | null>(null);

  const [workspaceNoteText, setWorkspaceNoteText] = useState("");
  const [draggingTaskId, setDraggingTaskId] = useState<number | null>(null);
  const [completeConfirmTaskId, setCompleteConfirmTaskId] = useState<number | null>(null);
  const [completeConfirmTaskTitle, setCompleteConfirmTaskTitle] = useState("");
  const [editingTaskId, setEditingTaskId] = useState<number | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDetail, setEditDetail] = useState("");
  const [editImageUrl, setEditImageUrl] = useState("");

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }
    localStorage.setItem(storageKeys.users, JSON.stringify(users));
    localStorage.setItem(storageKeys.workspaces, JSON.stringify(workspaces));
    localStorage.setItem(storageKeys.tasks, JSON.stringify(tasks));
    if (sessionUserId) {
      localStorage.setItem(storageKeys.sessionUserId, String(sessionUserId));
    } else {
      localStorage.removeItem(storageKeys.sessionUserId);
    }
  }, [users, workspaces, tasks, sessionUserId]);

  const canCreateAccounts = currentUser?.role === "superadmin" || currentUser?.role === "leader";
  const canCreateWorkspace = currentUser?.role === "superadmin" || currentUser?.role === "leader";
  const isSuperadmin = currentUser?.role === "superadmin";
  const isLeader = currentUser?.role === "leader";

  const allowedRoleOptions: Role[] =
    currentUser?.role === "superadmin" ? ["leader", "member"] : ["member"];

  const accessibleWorkspaces = useMemo(() => {
    if (!currentUser) {
      return [];
    }
    if (currentUser.role === "superadmin") {
      return workspaces;
    }
    if (currentUser.role === "leader") {
      return workspaces.filter((workspace) => workspace.leaderId === currentUser.id);
    }
    return workspaces.filter((workspace) => workspace.memberIds.includes(currentUser.id));
  }, [currentUser, workspaces]);

  const selectedWorkspace = useMemo(
    () => accessibleWorkspaces.find((item) => item.id === selectedWorkspaceId) ?? null,
    [accessibleWorkspaces, selectedWorkspaceId],
  );

  const workspaceUsers = useMemo(() => {
    if (!selectedWorkspace) {
      return [];
    }
    const userIds = [selectedWorkspace.leaderId, ...selectedWorkspace.memberIds];
    return users.filter((item) => userIds.includes(item.id));
  }, [selectedWorkspace, users]);

  const workspaceTasks = useMemo(() => {
    if (!selectedWorkspace) {
      return [];
    }
    return tasks.filter((item) => item.workspaceId === selectedWorkspace.id);
  }, [tasks, selectedWorkspace]);

  const submitLogin = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const user = users.find(
      (candidate) =>
        candidate.email.toLowerCase() === loginEmail.trim().toLowerCase() &&
        candidate.password === loginPassword,
    );

    if (!user) {
      setLoginError("Sai email hoặc mật khẩu.");
      return;
    }

    setSessionUserId(user.id);
    setLoginError("");
  };

  const logout = () => {
    setSessionUserId(null);
    setSelectedWorkspaceId(null);
  };

  const createAccount = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!currentUser || !canCreateAccounts) {
      return;
    }

    const normalizedEmail = newAccountEmail.trim().toLowerCase();
    if (!normalizedEmail || !newAccountPassword.trim()) {
      setAccountMessage("Điền đủ email và mật khẩu.");
      return;
    }

    if (users.some((user) => user.email === normalizedEmail)) {
      setAccountMessage("Email đã tồn tại.");
      return;
    }

    if (!allowedRoleOptions.includes(newAccountRole)) {
      setAccountMessage("Bạn không có quyền tạo role này.");
      return;
    }

    const newUser: User = {
      id: Date.now(),
      email: normalizedEmail,
      password: newAccountPassword,
      role: newAccountRole,
    };

    setUsers((prev) => [newUser, ...prev]);
    setNewAccountEmail("");
    setNewAccountPassword("");
    setNewAccountRole(allowedRoleOptions[0]);
    setAccountMessage(`Đã tạo tài khoản ${newUser.email}.`);
  };

  const createWorkspace = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!currentUser || !canCreateWorkspace || !workspaceName.trim()) {
      return;
    }

    const newWorkspace: Workspace = {
      id: Date.now(),
      name: workspaceName.trim(),
      leaderId: currentUser.id,
      memberIds: [],
      notes: [],
    };

    setWorkspaces((prev) => [newWorkspace, ...prev]);
    setWorkspaceName("");
  };

  const openCreateWorkspaceModal = () => {
    setModalWorkspaceId(null);
    setModalWorkspaceName("");
    setModalWorkspaceMemberIds([]);
    setShowCreateWorkspaceModal(true);
  };

  const createWorkspaceFromModal = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!currentUser || !modalWorkspaceName.trim()) {
      return;
    }

    const newWorkspace: Workspace = {
      id: Date.now(),
      name: modalWorkspaceName.trim(),
      leaderId: currentUser.id,
      memberIds: modalWorkspaceMemberIds,
      notes: [],
    };

    setWorkspaces((prev) => [newWorkspace, ...prev]);
    setShowCreateWorkspaceModal(false);
    setModalWorkspaceName("");
    setModalWorkspaceMemberIds([]);
  };

  const openEditWorkspaceModal = (workspace: Workspace) => {
    setModalWorkspaceId(workspace.id);
    setModalWorkspaceName(workspace.name);
    setModalWorkspaceMemberIds(workspace.memberIds);
    setShowEditWorkspaceModal(true);
  };

  const saveWorkspaceFromModal = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!modalWorkspaceId || !modalWorkspaceName.trim()) {
      return;
    }
    setWorkspaces((prev) =>
      prev.map((workspace) =>
        workspace.id === modalWorkspaceId
          ? {
            ...workspace,
            name: modalWorkspaceName.trim(),
            memberIds: modalWorkspaceMemberIds,
          }
          : workspace,
      ),
    );
    setShowEditWorkspaceModal(false);
    setModalWorkspaceId(null);
  };

  const deleteWorkspace = (workspaceId: number) => {
    setWorkspaces((prev) => prev.filter((workspace) => workspace.id !== workspaceId));
    setTasks((prev) => prev.filter((task) => task.workspaceId !== workspaceId));
    if (selectedWorkspaceId === workspaceId) {
      setSelectedWorkspaceId(null);
    }
    if (detailWorkspaceId === workspaceId) {
      setDetailWorkspaceId(null);
    }
  };

  const createMemberFromPopup = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!currentUser || !canCreateAccounts) {
      return;
    }

    const normalizedEmail = newAccountEmail.trim().toLowerCase();
    if (!normalizedEmail || !newAccountPassword.trim()) {
      setAccountMessage("Điền đủ email và mật khẩu.");
      return;
    }

    if (users.some((user) => user.email === normalizedEmail)) {
      setAccountMessage("Email đã tồn tại.");
      return;
    }

    const newUser: User = {
      id: Date.now(),
      email: normalizedEmail,
      password: newAccountPassword,
      role: "member",
    };

    setUsers((prev) => [newUser, ...prev]);
    setNewAccountEmail("");
    setNewAccountPassword("");
    setAccountMessage(`Đã tạo tài khoản ${newUser.email}.`);
    setShowCreateMemberModal(false);
  };

  const changeSuperadminPassword = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!currentUser || currentUser.role !== "superadmin") {
      return;
    }
    if (currentUser.password !== superadminCurrentPassword) {
      setAccountManageMessage("Mật khẩu hiện tại không đúng.");
      return;
    }
    if (!superadminNewPassword.trim() || superadminNewPassword.length < 6) {
      setAccountManageMessage("Mật khẩu mới tối thiểu 6 ký tự.");
      return;
    }
    if (superadminNewPassword !== superadminConfirmPassword) {
      setAccountManageMessage("Mật khẩu xác nhận không khớp.");
      return;
    }

    setUsers((prev) =>
      prev.map((user) =>
        user.id === currentUser.id
          ? {
            ...user,
            password: superadminNewPassword,
          }
          : user,
      ),
    );
    setSuperadminCurrentPassword("");
    setSuperadminNewPassword("");
    setSuperadminConfirmPassword("");
    setAccountManageMessage("Đổi mật khẩu superadmin thành công.");
  };

  const canManageTargetUser = (target: User) => {
    if (!currentUser) {
      return false;
    }
    if (currentUser.role === "superadmin") {
      return target.role !== "superadmin";
    }
    if (currentUser.role === "leader") {
      return target.role === "member";
    }
    return false;
  };

  const updateUserPassword = (userId: number) => {
    if (!currentUser) {
      return;
    }

    const target = users.find((user) => user.id === userId);
    if (!target || !canManageTargetUser(target)) {
      setAccountManageMessage("Bạn không có quyền cập nhật tài khoản này.");
      return;
    }

    const nextPassword = userPasswordDrafts[userId]?.trim() ?? "";
    if (!nextPassword || nextPassword.length < 6) {
      setAccountManageMessage("Mật khẩu mới tối thiểu 6 ký tự.");
      return;
    }

    setUsers((prev) =>
      prev.map((user) =>
        user.id === userId
          ? {
            ...user,
            password: nextPassword,
          }
          : user,
      ),
    );

    setUserPasswordDrafts((prev) => ({ ...prev, [userId]: "" }));
    setAccountManageMessage("Đã cập nhật mật khẩu tài khoản.");
  };

  const deleteAccount = (userId: number) => {
    if (!currentUser) {
      return;
    }
    if (userId === currentUser.id) {
      setAccountManageMessage("Không thể xoá chính tài khoản đang đăng nhập.");
      return;
    }

    const target = users.find((user) => user.id === userId);
    if (!target || !canManageTargetUser(target)) {
      setAccountManageMessage("Bạn không có quyền xoá tài khoản này.");
      return;
    }

    setUsers((prev) => prev.filter((user) => user.id !== userId));
    setWorkspaces((prev) =>
      prev.map((workspace) => ({
        ...workspace,
        leaderId: workspace.leaderId === userId ? currentUser.id : workspace.leaderId,
        memberIds: workspace.memberIds.filter((id) => id !== userId),
        notes: workspace.notes.filter((note) => note.authorId !== userId),
      })),
    );
    setTasks((prev) =>
      prev.map((task) => ({
        ...task,
        creatorId: task.creatorId === userId ? currentUser.id : task.creatorId,
        todoAssigneeIds: task.todoAssigneeIds.filter((id) => id !== userId),
        todoAssigneeId:
          task.todoAssigneeIds.filter((id) => id !== userId)[0] ??
          (task.todoAssigneeId === userId ? null : task.todoAssigneeId),
      })),
    );
    setAccountManageMessage(`Đã xoá tài khoản ${target.email}.`);
  };

  const addMembersToWorkspace = () => {
    if (!currentUser || !selectedWorkspace) {
      return;
    }

    if (addMemberDraftIds.length === 0) {
      return;
    }

    const isLeader =
      currentUser.role === "superadmin" ||
      (currentUser.role === "leader" && selectedWorkspace.leaderId === currentUser.id);

    if (!isLeader) {
      return;
    }

    setWorkspaces((prev) =>
      prev.map((workspace) => {
        if (workspace.id !== selectedWorkspace.id) {
          return workspace;
        }
        const nextMemberIds = addMemberDraftIds.reduce<number[]>((acc, memberId) => {
          if (acc.includes(memberId)) {
            return acc;
          }
          return [...acc, memberId];
        }, workspace.memberIds);
        return { ...workspace, memberIds: nextMemberIds };
      }),
    );
    setAddMemberDraftIds([]);
    setShowAddMemberPopover(false);
  };

  const cancelAddMemberPopover = () => {
    setAddMemberDraftIds([]);
    setShowAddMemberPopover(false);
  };

  const toggleAddMemberDraft = (memberId: number) => {
    setAddMemberDraftIds((prev) =>
      prev.includes(memberId) ? prev.filter((id) => id !== memberId) : [...prev, memberId],
    );
  };

  const createTaskFromInput = () => {
    if (!currentUser || !selectedWorkspace || !newTaskTitle.trim()) {
      return false;
    }

    const newTask: Task = {
      id: Date.now(),
      workspaceId: selectedWorkspace.id,
      title: newTaskTitle.trim(),
      detail: newTaskDetail.trim(),
      imageUrl: newTaskImageUrl.trim(),
      status: "task",
      creatorId: currentUser.id,
      todoNote: "",
      todoAssigneeIds: [],
      todoAssigneeId: null,
      workTime: "Vô hạn",
      doneChecked: false,
      reviewNote: "",
    };

    setTasks((prev) => [newTask, ...prev]);
    setNewTaskTitle("");
    setNewTaskDetail("");
    setNewTaskImageUrl("");
    return true;
  };

  const submitTaskFromModal = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const created = createTaskFromInput();
    if (created) {
      setShowTaskModal(false);
    }
  };

  const startEditTask = (task: Task) => {
    setEditingTaskId(task.id);
    setEditTitle(task.title);
    setEditDetail(task.detail);
    setEditImageUrl(task.imageUrl);
  };

  const saveEditTask = (taskId: number) => {
    setTasks((prev) =>
      prev.map((item) =>
        item.id === taskId
          ? {
            ...item,
            title: editTitle.trim(),
            detail: editDetail.trim(),
            imageUrl: editImageUrl.trim(),
          }
          : item,
      ),
    );
    setEditingTaskId(null);
  };

  const deleteTask = (taskId: number) => {
    setTasks((prev) => prev.filter((item) => item.id !== taskId));
  };

  const isLeaderInWorkspace = (workspace: Workspace | null) => {
    if (!currentUser || !workspace) {
      return false;
    }
    return currentUser.role === "superadmin" || workspace.leaderId === currentUser.id;
  };

  const canMoveByRole = (from: BoardStatus, to: BoardStatus) => {
    if (!currentUser) {
      return false;
    }
    if (currentUser.role === "superadmin" || currentUser.role === "leader") {
      return true;
    }
    return from === "todo" && to === "done";
  };

  const openMemberCompleteConfirm = (task: Task) => {
    setCompleteConfirmTaskId(task.id);
    setCompleteConfirmTaskTitle(task.title);
  };

  const confirmMemberCompleteTask = () => {
    if (!completeConfirmTaskId) {
      return;
    }
    moveTask(completeConfirmTaskId, "done");
    setCompleteConfirmTaskId(null);
    setCompleteConfirmTaskTitle("");
  };

  const cancelMemberCompleteTask = () => {
    setCompleteConfirmTaskId(null);
    setCompleteConfirmTaskTitle("");
  };

  const moveTask = (taskId: number, nextStatus: BoardStatus) => {
    setTasks((prev) =>
      prev.map((item) => {
        if (item.id !== taskId) {
          return item;
        }
        if (!canMoveByRole(item.status, nextStatus)) {
          return item;
        }
        return {
          ...item,
          status: nextStatus,
          doneChecked: nextStatus === "done" ? item.doneChecked : false,
          reviewNote: nextStatus === "todo" ? item.reviewNote : "",
        };
      }),
    );
  };

  const onDragStartTask = (task: Task) => {
    setDraggingTaskId(task.id);
  };

  const onDropColumn = (event: DragEvent<HTMLElement>, targetStatus: BoardStatus) => {
    event.preventDefault();
    if (!draggingTaskId) {
      return;
    }
    const draggedTask = tasks.find((item) => item.id === draggingTaskId);
    if (!draggedTask || draggedTask.status === targetStatus) {
      setDraggingTaskId(null);
      return;
    }
    if (
      draggedTask.status === "done" &&
      targetStatus === "todo" &&
      isLeaderInWorkspace(selectedWorkspace)
    ) {
      returnDoneToTodo(draggedTask);
      setDraggingTaskId(null);
      return;
    }

    if (
      currentUser?.role === "member" &&
      draggedTask.status === "todo" &&
      targetStatus === "done"
    ) {
      openMemberCompleteConfirm(draggedTask);
      setDraggingTaskId(null);
      return;
    }

    moveTask(draggingTaskId, targetStatus);
    setDraggingTaskId(null);
  };

  const addWorkspaceNote = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!currentUser || !selectedWorkspace || !workspaceNoteText.trim()) {
      return;
    }

    const newNote: WorkspaceNote = {
      id: Date.now(),
      authorId: currentUser.id,
      content: workspaceNoteText.trim(),
      createdAt: new Date().toISOString(),
    };

    setWorkspaces((prev) =>
      prev.map((workspace) =>
        workspace.id === selectedWorkspace.id
          ? { ...workspace, notes: [...workspace.notes, newNote] }
          : workspace,
      ),
    );
    setWorkspaceNoteText("");
  };

  const returnDoneToTodo = (task: Task) => {
    if (!isLeaderInWorkspace(selectedWorkspace)) {
      return;
    }
    const note = window.prompt("Nhập ghi chú màu vàng khi trả lại Todo:", "") ?? "";
    if (!note.trim()) {
      return;
    }
    setTasks((prev) =>
      prev.map((item) =>
        item.id === task.id
          ? {
            ...item,
            status: "todo",
            doneChecked: false,
            reviewNote: note.trim(),
          }
          : item,
      ),
    );
  };

  const updateTodoMeta = (
    taskId: number,
    patch: Partial<Pick<Task, "todoNote" | "todoAssigneeId" | "todoAssigneeIds" | "workTime">>,
  ) => {
    setTasks((prev) => prev.map((item) => (item.id === taskId ? { ...item, ...patch } : item)));
  };

  const openByPopover = (task: Task) => {
    setByPopoverTaskId(task.id);
    setByDraftIds(task.todoAssigneeIds);
  };

  const toggleByMember = (memberId: number) => {
    setByDraftIds((prev) =>
      prev.includes(memberId) ? prev.filter((id) => id !== memberId) : [...prev, memberId],
    );
  };

  const openNoteEditor = (taskId: number, currentNote: string) => {
    setNoteEditorTaskId(taskId);
    setNoteDraft(currentNote);
  };

  const saveTodoNote = (taskId: number) => {
    updateTodoMeta(taskId, { todoNote: noteDraft });
    setNoteEditorTaskId(null);
    setNoteDraft("");
  };

  const getNoteTitle = (note: string) => {
    const firstLine = note.split("\n")[0]?.trim() ?? "";
    if (!firstLine) {
      return "Note";
    }
    return firstLine.length > 24 ? `${firstLine.slice(0, 24)}...` : firstLine;
  };

  useEffect(() => {
    if (!byPopoverTaskId) {
      return;
    }

    const handleClickOutside = (event: MouseEvent) => {
      if (!byPopoverRef.current?.contains(event.target as Node)) {
        updateTodoMeta(byPopoverTaskId, {
          todoAssigneeIds: byDraftIds,
          todoAssigneeId: byDraftIds[0] ?? null,
        });
        setByPopoverTaskId(null);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [byPopoverTaskId, byDraftIds]);

  if (!isHydrated) {
    return (
      <main className="app-shell auth-shell">
        <section className="composer-card">
          <p className="eyebrow">Task App</p>
          <h1>Đang tải...</h1>
        </section>
      </main>
    );
  }

  if (!currentUser) {
    return (
      <main className="app-shell auth-shell">
        <section className="composer-card">
          <p className="eyebrow">Task App</p>
          <h1>Đăng nhập</h1>
          <form className="stack-form" onSubmit={submitLogin}>
            <input
              value={loginEmail}
              onChange={(event) => setLoginEmail(event.target.value)}
              placeholder="Email"
              type="email"
            />
            <input
              value={loginPassword}
              onChange={(event) => setLoginPassword(event.target.value)}
              placeholder="Mật khẩu"
              type="password"
            />
            <button className="primary-btn" type="submit">
              Vào hệ thống
            </button>
            {loginError ? <p className="error-text">{loginError}</p> : null}
          </form>
        </section>
      </main>
    );
  }

  const memberPool = users.filter((item) => item.role === "member");
  const selectableMembers = selectedWorkspace
    ? memberPool.filter((member) => !selectedWorkspace.memberIds.includes(member.id))
    : [];
  const manageableUsers = users.filter((user) => canManageTargetUser(user));

  if (currentUser.role === "member") {
    return (
      <main className="app-shell leader-layout">
        <header className="topbar">
          <div>
            <p className="eyebrow">Task App</p>
            <h1>Member Dashboard</h1>
            <p className="helper-text">
              Đăng nhập: <strong>{currentUser.email}</strong> ({currentUser.role})
            </p>
          </div>
          <div className="topbar-actions">
            <button className="ghost-btn" onClick={logout} type="button">
              Đăng xuất
            </button>
          </div>
        </header>

        <div className="leader-main-grid">
          <aside className="composer-card leader-sidebar">
            <h2>Điều hướng</h2>
            <div className="leader-menu-list">
              <button type="button" className="ghost-btn menu-active">
                Workspace
              </button>
              <div className="workspace-child-list">
                {accessibleWorkspaces.length === 0 ? (
                  <p className="helper-text">Chưa có workspace.</p>
                ) : (
                  accessibleWorkspaces.map((workspace) => (
                    <button
                      key={workspace.id}
                      type="button"
                      className={`ghost-btn child-workspace-btn ${selectedWorkspaceId === workspace.id ? "menu-active" : ""}`}
                      onClick={() => setSelectedWorkspaceId(workspace.id)}
                    >
                      • {workspace.name}
                    </button>
                  ))
                )}
              </div>
            </div>
          </aside>

          <section className="leader-content-area">
            {!selectedWorkspace ? (
              <section className="composer-card">
                <h2>Workspace</h2>
                <p className="helper-text">Chọn workspace ở thanh bên trái để bắt đầu làm việc.</p>
              </section>
            ) : (
              <>
                <section className="composer-card">
                  <div className="workspace-head-row">
                    <div>
                      <h2>{selectedWorkspace.name}</h2>
                      <p className="helper-text">Chia 4 phần: Task / Todo / Done / Note chung</p>
                    </div>
                    <button className="ghost-btn" type="button" onClick={() => setSelectedWorkspaceId(null)}>
                      ← Quay lại danh sách workspace
                    </button>
                  </div>
                </section>

                <section className="board-4">
                  <article
                    className="board-column"
                    onDragOver={(event) => event.preventDefault()}
                    onDrop={(event) => onDropColumn(event, "task")}
                  >
                    <h3 className="column-title">
                      Task
                      <span className="title-hint" tabIndex={0}>
                        *
                        <span className="title-tooltip">Member không thể tạo hoặc kéo task ở khung này.</span>
                      </span>
                    </h3>

                    <div className="task-list">
                      {workspaceTasks
                        .filter((task) => task.status === "task")
                        .map((task) => (
                          <div
                            className="task-card"
                            key={task.id}
                            draggable={false}
                          >
                            <details className="task-card-collapse">
                              <summary>{task.title}</summary>
                              <div className="task-card-collapse-body">
                                {task.imageUrl ? (
                                  <img src={task.imageUrl} alt={task.title} className="task-image" />
                                ) : null}
                                <p>{task.detail || "Không có chi tiết."}</p>
                              </div>
                            </details>
                          </div>
                        ))}
                    </div>
                  </article>

                  <article
                    className="board-column"
                    onDragOver={(event) => event.preventDefault()}
                    onDrop={(event) => onDropColumn(event, "todo")}
                  >
                    <h3 className="column-title">
                      Todo
                      <span className="title-hint" tabIndex={0}>
                        *
                        <span className="title-tooltip">Member chỉ được kéo từ Todo sang Done và chỉnh nội dung trong Todo.</span>
                      </span>
                    </h3>
                    <div className="task-list">
                      {workspaceTasks
                        .filter((task) => task.status === "todo")
                        .map((task) => (
                          <div
                            className="task-card"
                            key={task.id}
                            draggable
                            onDragStart={() => onDragStartTask(task)}
                          >
                            <details className="todo-task-collapse">
                              <summary>{task.title}</summary>
                              <div className="todo-task-body">
                                {task.imageUrl ? <img src={task.imageUrl} alt={task.title} className="task-image" /> : null}
                                <div className="todo-card-head">
                                  <p>{task.detail || "Không có chi tiết."}</p>
                                  <div className="by-popover-wrap" ref={byPopoverTaskId === task.id ? byPopoverRef : null}>
                                    <button type="button" className="by-trigger-btn" onClick={() => openByPopover(task)}>
                                      by
                                    </button>
                                    {byPopoverTaskId === task.id ? (
                                      <div className="by-popover-panel">
                                        {workspaceUsers.map((user) => (
                                          <button
                                            key={user.id}
                                            type="button"
                                            className={`by-member-item ${byDraftIds.includes(user.id) ? "selected" : ""}`}
                                            onClick={() => toggleByMember(user.id)}
                                          >
                                            {user.email}
                                          </button>
                                        ))}
                                      </div>
                                    ) : null}
                                  </div>
                                </div>

                                {task.reviewNote ? <p className="yellow-note">Yêu cầu sửa: {task.reviewNote}</p> : null}
                                {task.todoNote ? (
                                  <details className="todo-note-collapse">
                                    <summary>{getNoteTitle(task.todoNote)}</summary>
                                    <p>{task.todoNote}</p>
                                  </details>
                                ) : null}

                                <div className="note-editor-wrap">
                                  <button type="button" onClick={() => openNoteEditor(task.id, task.todoNote)}>
                                    Thêm note
                                  </button>
                                  {noteEditorTaskId === task.id ? (
                                    <div className="note-editor-popover">
                                      <textarea
                                        value={noteDraft}
                                        rows={3}
                                        placeholder="Nhập note todo"
                                        onChange={(event) => setNoteDraft(event.target.value)}
                                      />
                                      <div className="actions">
                                        <button type="button" onClick={() => saveTodoNote(task.id)}>
                                          Lưu note
                                        </button>
                                        <button type="button" onClick={() => setNoteEditorTaskId(null)}>
                                          Đóng
                                        </button>
                                      </div>
                                    </div>
                                  ) : null}
                                </div>
                              </div>
                            </details>
                          </div>
                        ))}
                    </div>
                  </article>

                  <article
                    className="board-column"
                    onDragOver={(event) => event.preventDefault()}
                    onDrop={(event) => onDropColumn(event, "done")}
                  >
                    <h3 className="column-title">
                      Done
                      <span className="title-hint" tabIndex={0}>
                        *
                        <span className="title-tooltip">Member chỉ xem danh sách đã hoàn thành, không kéo ngược về Todo.</span>
                      </span>
                    </h3>
                    <div className="task-list">
                      {workspaceTasks
                        .filter((task) => task.status === "done")
                        .map((task) => (
                          <div
                            className="task-card"
                            key={task.id}
                            draggable={false}
                          >
                            <details className="task-card-collapse">
                              <summary>{task.title}</summary>
                              <div className="task-card-collapse-body">
                                <p>{task.todoNote || "Chưa có note todo."}</p>
                                <p>
                                  Người làm: {task.todoAssigneeIds.length === 0
                                    ? "Chưa gán"
                                    : users
                                      .filter((user) => task.todoAssigneeIds.includes(user.id))
                                      .map((user) => user.email)
                                      .join(", ")}
                                </p>
                              </div>
                            </details>
                          </div>
                        ))}
                    </div>
                  </article>

                  <article className="board-column large-note-column">
                    <h3>Chat chung</h3>
                    <div className="shared-chat-box">
                      <div className="shared-chat-messages">
                        {selectedWorkspace.notes.length === 0 ? (
                          <p className="helper-text">Chưa có note.</p>
                        ) : (
                          selectedWorkspace.notes.map((note) => {
                            const isMine = note.authorId === currentUser.id;
                            return (
                              <div
                                key={note.id}
                                className={`shared-chat-message ${isMine ? "mine" : "other"}`}
                              >
                                <strong>{users.find((item) => item.id === note.authorId)?.email ?? "Ẩn danh"}</strong>
                                <p>{note.content}</p>
                              </div>
                            );
                          })
                        )}
                      </div>

                      <form className="shared-chat-composer" onSubmit={addWorkspaceNote}>
                        <textarea
                          value={workspaceNoteText}
                          onChange={(event) => setWorkspaceNoteText(event.target.value)}
                          rows={3}
                          placeholder="Nhắn note chung cho workspace"
                        />
                        <button className="primary-btn shared-chat-send-btn" type="submit">
                          Gửi
                        </button>
                      </form>
                    </div>
                  </article>
                </section>
              </>
            )}
          </section>
        </div>

        {completeConfirmTaskId ? (
          <section className="modal-overlay" role="dialog" aria-modal="true">
            <div className="modal-card">
              <h3>Đã hoàn thành &quot;{completeConfirmTaskTitle}&quot;?</h3>
              <div className="actions">
                <button className="primary-btn" type="button" onClick={confirmMemberCompleteTask}>
                  Đồng ý
                </button>
                <button type="button" onClick={cancelMemberCompleteTask}>
                  Quay lại
                </button>
              </div>
            </div>
          </section>
        ) : null}
      </main>
    );
  }

  if (isLeader) {
    return (
      <main className="app-shell leader-layout">
        <header className="topbar">
          <div>
            <p className="eyebrow">Task App</p>
            <h1>Leader Dashboard</h1>
            <p className="helper-text">
              Đăng nhập: <strong>{currentUser.email}</strong> ({currentUser.role})
            </p>
          </div>
          <div className="topbar-actions">
            <button className="ghost-btn" onClick={logout} type="button">
              Đăng xuất
            </button>
          </div>
        </header>

        <div className="leader-main-grid">
          <aside className="composer-card leader-sidebar">
            <h2>Điều hướng</h2>
            <div className="leader-menu-list">
              <button
                type="button"
                className={`ghost-btn ${leaderTab === "workspace" ? "menu-active" : ""}`}
                onClick={() => setLeaderTab("workspace")}
              >
                1) Workspace
              </button>

              {leaderTab === "workspace" ? (
                <div className="workspace-child-list">
                  {accessibleWorkspaces.length === 0 ? (
                    <p className="helper-text">Chưa có workspace.</p>
                  ) : (
                    accessibleWorkspaces.map((workspace) => (
                      <button
                        key={workspace.id}
                        type="button"
                        className={`ghost-btn child-workspace-btn ${selectedWorkspaceId === workspace.id ? "menu-active" : ""}`}
                        onClick={() => setSelectedWorkspaceId(workspace.id)}
                      >
                        • {workspace.name}
                      </button>
                    ))
                  )}
                </div>
              ) : null}

              <button
                type="button"
                className={`ghost-btn ${leaderTab === "workspace-manage" ? "menu-active" : ""}`}
                onClick={() => setLeaderTab("workspace-manage")}
              >
                2) Quản lý workspace
              </button>

              <button
                type="button"
                className={`ghost-btn ${leaderTab === "member-manage" ? "menu-active" : ""}`}
                onClick={() => setLeaderTab("member-manage")}
              >
                3) Quản lý member
              </button>
            </div>
          </aside>

          <section className="leader-content-area">
            {leaderTab === "workspace" ? (
              !selectedWorkspace ? (
                <section className="composer-card">
                  <h2>Workspace</h2>
                  <p className="helper-text">Chọn workspace ở thanh bên trái để bắt đầu làm việc.</p>
                </section>
              ) : (
                <>
                  <section className="composer-card workspace-summary-card">
                    <div className="workspace-summary-row">
                      <div className="workspace-count-chip">
                        <strong>{selectedWorkspace.memberIds.length} người đang tham gia</strong>
                        <button
                          type="button"
                          className="text-link-btn"
                          onClick={() =>
                            setDetailWorkspaceId((prev) => (prev === selectedWorkspace.id ? null : selectedWorkspace.id))
                          }
                        >
                          Chi tiết
                        </button>
                        {detailWorkspaceId === selectedWorkspace.id ? (
                          <div className="member-detail-popover">
                            <strong>Thành viên:</strong>
                            <ul>
                              {selectedWorkspace.memberIds.length === 0 ? (
                                <li>Chưa có thành viên.</li>
                              ) : selectedWorkspace.memberIds.map((memberId) => (
                                <li key={memberId}>{users.find((u) => u.id === memberId)?.email ?? "N/A"}</li>
                              ))}
                            </ul>
                          </div>
                        ) : null}
                      </div>

                      <div className="workspace-add-member-inline workspace-add-member-popover-wrap">
                        <button
                          className="primary-btn"
                          type="button"
                          onClick={() => {
                            setShowAddMemberPopover((prev) => {
                              const next = !prev;
                              if (!next) {
                                setAddMemberDraftIds([]);
                              }
                              return next;
                            });
                          }}
                        >
                          + Thêm thành viên
                        </button>
                        {showAddMemberPopover ? (
                          <div className="workspace-add-member-popover">
                            {selectableMembers.length === 0 ? (
                              <p className="helper-text">Không còn thành viên để thêm.</p>
                            ) : selectableMembers.map((member) => (
                              <button
                                key={member.id}
                                type="button"
                                className={`member-picker-item ${addMemberDraftIds.includes(member.id) ? "selected" : ""}`}
                                onClick={() => toggleAddMemberDraft(member.id)}
                              >
                                {member.email}
                              </button>
                            ))}
                            <div className="workspace-add-member-popover-actions">
                              <button
                                type="button"
                                className="primary-btn"
                                onClick={addMembersToWorkspace}
                                disabled={addMemberDraftIds.length === 0}
                              >
                                Thêm
                              </button>
                              <button type="button" className="ghost-btn" onClick={cancelAddMemberPopover}>
                                Huỷ
                              </button>
                            </div>
                          </div>
                        ) : null}
                      </div>
                    </div>
                  </section>

                  <section className="board-4">
                    <article
                      className="board-column"
                      onDragOver={(event) => event.preventDefault()}
                      onDrop={(event) => onDropColumn(event, "task")}
                    >
                      <h3 className="column-title">
                        Task
                        <span className="title-hint" tabIndex={0}>
                          *
                          <span className="title-tooltip">Thêm task.</span>
                        </span>
                      </h3>

                      <div className="task-list">
                        {workspaceTasks
                          .filter((task) => task.status === "task")
                          .map((task) => {
                            const canManage = task.creatorId === currentUser.id || isLeaderInWorkspace(selectedWorkspace);
                            return (
                              <div
                                className="task-card"
                                key={task.id}
                                draggable
                                onDragStart={() => onDragStartTask(task)}
                              >
                                {editingTaskId === task.id ? (
                                  <div className="stack-form">
                                    <p className="field-label">Tên task</p>
                                    <input value={editTitle} onChange={(event) => setEditTitle(event.target.value)} />
                                    <p className="field-label">Chi tiết task</p>
                                    <textarea
                                      value={editDetail}
                                      onChange={(event) => setEditDetail(event.target.value)}
                                      rows={3}
                                    />
                                    <div className="actions">
                                      <button type="button" onClick={() => saveEditTask(task.id)}>
                                        Lưu
                                      </button>
                                      <button type="button" onClick={() => setEditingTaskId(null)}>
                                        Huỷ
                                      </button>
                                    </div>
                                  </div>
                                ) : (
                                  <details className="task-card-collapse">
                                    <summary>{task.title}</summary>
                                    <div className="task-card-collapse-body">
                                      {task.imageUrl ? (
                                        <img src={task.imageUrl} alt={task.title} className="task-image" />
                                      ) : null}
                                      <p>{task.detail || "Không có chi tiết."}</p>
                                      <div className="actions">
                                        {canManage ? (
                                          <>
                                            <button type="button" onClick={() => startEditTask(task)}>
                                              Sửa
                                            </button>
                                            <button type="button" onClick={() => deleteTask(task.id)}>
                                              Xoá
                                            </button>
                                          </>
                                        ) : null}
                                      </div>
                                    </div>
                                  </details>
                                )}
                              </div>
                            );
                          })}
                      </div>

                      <button className="primary-btn add-task-bottom-btn" type="button" onClick={() => setShowTaskModal(true)}>
                        + Thêm task
                      </button>
                    </article>

                    <article
                      className="board-column"
                      onDragOver={(event) => event.preventDefault()}
                      onDrop={(event) => onDropColumn(event, "todo")}
                    >
                      <h3 className="column-title">
                        Todo
                        <span className="title-hint" tabIndex={0}>
                          *
                          <span className="title-tooltip">Task kéo vào Todo có thể thêm note và người làm.</span>
                        </span>
                      </h3>
                      <div className="task-list">
                        {workspaceTasks
                          .filter((task) => task.status === "todo")
                          .map((task) => (
                            <div
                              className="task-card"
                              key={task.id}
                              draggable
                              onDragStart={() => onDragStartTask(task)}
                            >
                              <details className="todo-task-collapse">
                                <summary>{task.title}</summary>
                                <div className="todo-task-body">
                                  {task.imageUrl ? <img src={task.imageUrl} alt={task.title} className="task-image" /> : null}
                                  <div className="todo-card-head">
                                    <p>{task.detail || "Không có chi tiết."}</p>
                                    <div className="by-popover-wrap" ref={byPopoverTaskId === task.id ? byPopoverRef : null}>
                                      <button type="button" className="by-trigger-btn" onClick={() => openByPopover(task)}>
                                        by
                                      </button>
                                      {byPopoverTaskId === task.id ? (
                                        <div className="by-popover-panel">
                                          {workspaceUsers.map((user) => (
                                            <button
                                              key={user.id}
                                              type="button"
                                              className={`by-member-item ${byDraftIds.includes(user.id) ? "selected" : ""}`}
                                              onClick={() => toggleByMember(user.id)}
                                            >
                                              {user.email}
                                            </button>
                                          ))}
                                        </div>
                                      ) : null}
                                    </div>
                                  </div>

                                  {task.reviewNote ? <p className="yellow-note">Yêu cầu sửa: {task.reviewNote}</p> : null}
                                  {task.todoNote ? (
                                    <details className="todo-note-collapse">
                                      <summary>{getNoteTitle(task.todoNote)}</summary>
                                      <p>{task.todoNote}</p>
                                    </details>
                                  ) : null}

                                  <div className="note-editor-wrap">
                                    <button type="button" onClick={() => openNoteEditor(task.id, task.todoNote)}>
                                      Thêm note
                                    </button>
                                    {noteEditorTaskId === task.id ? (
                                      <div className="note-editor-popover">
                                        <textarea
                                          value={noteDraft}
                                          rows={3}
                                          placeholder="Nhập note todo"
                                          onChange={(event) => setNoteDraft(event.target.value)}
                                        />
                                        <div className="actions">
                                          <button type="button" onClick={() => saveTodoNote(task.id)}>
                                            Lưu note
                                          </button>
                                          <button type="button" onClick={() => setNoteEditorTaskId(null)}>
                                            Đóng
                                          </button>
                                        </div>
                                      </div>
                                    ) : null}
                                  </div>
                                </div>
                              </details>

                            </div>
                          ))}
                      </div>
                    </article>

                    <article
                      className="board-column"
                      onDragOver={(event) => event.preventDefault()}
                      onDrop={(event) => onDropColumn(event, "done")}
                    >
                      <h3 className="column-title">
                        Done
                        <span className="title-hint" tabIndex={0}>
                          *
                          <span className="title-tooltip">Tổ trưởng có thể tích đã xem, hoặc kéo/trả về Todo kèm ghi chú màu vàng.</span>
                        </span>
                      </h3>
                      <div className="task-list">
                        {workspaceTasks
                          .filter((task) => task.status === "done")
                          .map((task) => (
                            <div
                              className="task-card"
                              key={task.id}
                              draggable
                              onDragStart={() => onDragStartTask(task)}
                            >
                              <details className="task-card-collapse">
                                <summary>{task.title}</summary>
                                <div className="task-card-collapse-body">
                                  <p>{task.todoNote || "Chưa có note todo."}</p>
                                  <p>
                                    Người làm: {task.todoAssigneeIds.length === 0
                                      ? "Chưa gán"
                                      : users
                                        .filter((user) => task.todoAssigneeIds.includes(user.id))
                                        .map((user) => user.email)
                                        .join(", ")}
                                  </p>

                                  <label className="checkbox-row">
                                    <input
                                      type="checkbox"
                                      checked={task.doneChecked}
                                      onChange={(event) =>
                                        setTasks((prev) =>
                                          prev.map((item) =>
                                            item.id === task.id ? { ...item, doneChecked: event.target.checked } : item,
                                          ),
                                        )
                                      }
                                    />
                                    Đã xem
                                  </label>
                                </div>
                              </details>

                            </div>
                          ))}
                      </div>
                    </article>

                    <article className="board-column large-note-column">
                      <h3>Chat chung</h3>
                      <div className="shared-chat-box">
                        <div className="shared-chat-messages">
                          {selectedWorkspace.notes.length === 0 ? (
                            <p className="helper-text">Chưa có note.</p>
                          ) : (
                            selectedWorkspace.notes.map((note) => {
                              const isMine = note.authorId === currentUser.id;
                              return (
                                <div
                                  key={note.id}
                                  className={`shared-chat-message ${isMine ? "mine" : "other"}`}
                                >
                                  <strong>{users.find((item) => item.id === note.authorId)?.email ?? "Ẩn danh"}</strong>
                                  <p>{note.content}</p>
                                </div>
                              );
                            })
                          )}
                        </div>

                        <form className="shared-chat-composer" onSubmit={addWorkspaceNote}>
                          <textarea
                            value={workspaceNoteText}
                            onChange={(event) => setWorkspaceNoteText(event.target.value)}
                            rows={3}
                            placeholder="Nhắn note chung cho workspace"
                          />
                          <button className="primary-btn shared-chat-send-btn" type="submit">
                            Gửi
                          </button>
                        </form>
                      </div>
                    </article>
                  </section>

                  {showTaskModal ? (
                    <section className="modal-overlay" role="dialog" aria-modal="true">
                      <div className="modal-card">
                        <h3>Thêm task</h3>
                        <form className="stack-form" onSubmit={submitTaskFromModal}>
                          <p className="field-label">Tên task</p>
                          <input
                            value={newTaskTitle}
                            onChange={(event) => setNewTaskTitle(event.target.value)}
                            placeholder="Tên task"
                          />
                          <p className="field-label">Chi tiết task</p>
                          <textarea
                            value={newTaskDetail}
                            onChange={(event) => setNewTaskDetail(event.target.value)}
                            placeholder="Chi tiết task"
                            rows={4}
                          />

                          <div className="actions">
                            <button className="primary-btn" type="submit">
                              Thêm task
                            </button>
                            <button type="button" onClick={() => setShowTaskModal(false)}>
                              Đóng
                            </button>
                          </div>
                        </form>
                      </div>
                    </section>
                  ) : null}
                </>
              )
            ) : null}

            {leaderTab === "workspace-manage" ? (
              <>
                <section className="composer-card">
                  <div className="section-title-row">
                    <h2>Danh sách workspace</h2>
                    <button
                      className="circle-add-btn"
                      type="button"
                      aria-label="Thêm workspace"
                      onClick={openCreateWorkspaceModal}
                    >
                      +
                    </button>
                  </div>
                  <div className="workspace-table-wrap">
                    <table className="workspace-table">
                      <thead>
                        <tr>
                          <th>Tên workspace</th>
                          <th>Thành viên</th>
                          <th>Hành động</th>
                        </tr>
                      </thead>
                      <tbody>
                        {accessibleWorkspaces.length === 0 ? (
                          <tr>
                            <td colSpan={3}>Chưa có workspace.</td>
                          </tr>
                        ) : accessibleWorkspaces.map((workspace) => (
                          <tr key={workspace.id}>
                            <td>{workspace.name}</td>
                            <td>
                              <div className="member-count-wrap">
                                <span>{workspace.memberIds.length}</span>
                                <button
                                  type="button"
                                  className="text-link-btn"
                                  onClick={() =>
                                    setDetailWorkspaceId((prev) => (prev === workspace.id ? null : workspace.id))
                                  }
                                >
                                  Chi tiết
                                </button>
                                {detailWorkspaceId === workspace.id ? (
                                  <div className="member-detail-popover">
                                    <strong>Thành viên:</strong>
                                    <ul>
                                      {workspace.memberIds.length === 0 ? (
                                        <li>Chưa có thành viên.</li>
                                      ) : workspace.memberIds.map((memberId) => (
                                        <li key={memberId}>{users.find((u) => u.id === memberId)?.email ?? "N/A"}</li>
                                      ))}
                                    </ul>
                                  </div>
                                ) : null}
                              </div>
                            </td>
                            <td>
                              <div className="actions">
                                <button type="button" onClick={() => setSelectedWorkspaceId(workspace.id)}>
                                  Mở
                                </button>
                                <button type="button" onClick={() => openEditWorkspaceModal(workspace)}>
                                  Sửa
                                </button>
                                <button type="button" onClick={() => deleteWorkspace(workspace.id)}>
                                  Xoá
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>

                {showCreateWorkspaceModal ? (
                  <section className="modal-overlay" role="dialog" aria-modal="true">
                    <div className="modal-card">
                      <h3>Thêm workspace</h3>
                      <form className="stack-form" onSubmit={createWorkspaceFromModal}>
                        <input
                          value={modalWorkspaceName}
                          onChange={(event) => setModalWorkspaceName(event.target.value)}
                          placeholder="Tên workspace"
                        />

                        <div className="modal-member-picker">
                          <p className="helper-text">Chọn thành viên tham gia:</p>
                          {memberPool.length === 0 ? (
                            <p className="helper-text">Chưa có member để chọn.</p>
                          ) : memberPool.map((member) => (
                            <label key={member.id} className="checkbox-row">
                              <input
                                type="checkbox"
                                checked={modalWorkspaceMemberIds.includes(member.id)}
                                onChange={(event) =>
                                  setModalWorkspaceMemberIds((prev) =>
                                    event.target.checked
                                      ? [...prev, member.id]
                                      : prev.filter((id) => id !== member.id),
                                  )
                                }
                              />
                              {member.email}
                            </label>
                          ))}
                        </div>

                        <div className="actions">
                          <button className="primary-btn" type="submit">
                            Tạo workspace
                          </button>
                          <button type="button" onClick={() => setShowCreateWorkspaceModal(false)}>
                            Đóng
                          </button>
                        </div>
                      </form>
                    </div>
                  </section>
                ) : null}

                {showEditWorkspaceModal ? (
                  <section className="modal-overlay" role="dialog" aria-modal="true">
                    <div className="modal-card">
                      <h3>Sửa workspace</h3>
                      <form className="stack-form" onSubmit={saveWorkspaceFromModal}>
                        <input
                          value={modalWorkspaceName}
                          onChange={(event) => setModalWorkspaceName(event.target.value)}
                          placeholder="Tên workspace"
                        />

                        <div className="modal-member-picker">
                          <p className="helper-text">Sửa người tham gia:</p>
                          {memberPool.length === 0 ? (
                            <p className="helper-text">Chưa có member để chọn.</p>
                          ) : memberPool.map((member) => (
                            <label key={member.id} className="checkbox-row">
                              <input
                                type="checkbox"
                                checked={modalWorkspaceMemberIds.includes(member.id)}
                                onChange={(event) =>
                                  setModalWorkspaceMemberIds((prev) =>
                                    event.target.checked
                                      ? [...prev, member.id]
                                      : prev.filter((id) => id !== member.id),
                                  )
                                }
                              />
                              {member.email}
                            </label>
                          ))}
                        </div>

                        <div className="actions">
                          <button className="primary-btn" type="submit">
                            Lưu thay đổi
                          </button>
                          <button type="button" onClick={() => setShowEditWorkspaceModal(false)}>
                            Đóng
                          </button>
                        </div>
                      </form>
                    </div>
                  </section>
                ) : null}
              </>
            ) : null}

            {leaderTab === "member-manage" ? (
              <>
                <section className="composer-card">
                  <div className="section-title-row">
                    <h2>Danh sách member</h2>
                    <button
                      className="circle-add-btn"
                      type="button"
                      aria-label="Tạo member mới"
                      onClick={() => {
                        setNewAccountEmail("");
                        setNewAccountPassword("");
                        setAccountMessage("");
                        setShowCreateMemberModal(true);
                      }}
                    >
                      +
                    </button>
                  </div>
                  <div className="workspace-table-wrap account-table-wrap">
                    <table className="workspace-table">
                      <thead>
                        <tr>
                          <th>Email</th>
                          <th>Workspace</th>
                          <th>Task</th>
                        </tr>
                      </thead>
                      <tbody>
                        {manageableUsers.length === 0 ? (
                          <tr>
                            <td colSpan={3}>Chưa có member.</td>
                          </tr>
                        ) : manageableUsers.map((user) => (
                          <tr key={user.id}>
                            <td>{user.email}</td>
                            <td>
                              {accessibleWorkspaces
                                .filter((workspace) => workspace.memberIds.includes(user.id))
                                .map((workspace) => workspace.name)
                                .join(", ") || "Chưa tham gia workspace"}
                            </td>
                            <td>
                              {tasks
                                .filter(
                                  (task) =>
                                    task.todoAssigneeIds.includes(user.id) &&
                                    task.status === "todo" &&
                                    accessibleWorkspaces.some((workspace) => workspace.id === task.workspaceId),
                                )
                                .map((task) => task.title)
                                .join(", ") || "Chưa có task đang làm"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>

                {showCreateMemberModal ? (
                  <section className="modal-overlay" role="dialog" aria-modal="true">
                    <div className="modal-card">
                      <h3>Tạo member mới</h3>
                      <form className="stack-form" onSubmit={createMemberFromPopup}>
                        <input
                          value={newAccountEmail}
                          onChange={(event) => setNewAccountEmail(event.target.value)}
                          placeholder="Email member"
                          type="email"
                        />
                        <input
                          value={newAccountPassword}
                          onChange={(event) => setNewAccountPassword(event.target.value)}
                          placeholder="Mật khẩu"
                          type="text"
                        />
                        <div className="actions">
                          <button className="primary-btn" type="submit">
                            Tạo member
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setShowCreateMemberModal(false);
                              setAccountMessage("");
                            }}
                          >
                            Đóng
                          </button>
                        </div>
                        {accountMessage ? <p className="helper-text">{accountMessage}</p> : null}
                      </form>
                    </div>
                  </section>
                ) : null}
              </>
            ) : null}
          </section>
        </div>
      </main>
    );
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <div>
          <p className="eyebrow">Task App</p>
          <h1>Workspace Board</h1>
          <p className="helper-text">
            Đăng nhập: <strong>{currentUser.email}</strong> ({currentUser.role})
          </p>
        </div>
        <div className="topbar-actions">
          <button className="ghost-btn" onClick={logout} type="button">
            Đăng xuất
          </button>
        </div>
      </header>

      {canCreateAccounts ? (
        <section className="composer-card">
          <h2>Tạo tài khoản</h2>
          <form className="composer-grid" onSubmit={createAccount}>
            <input
              value={newAccountEmail}
              onChange={(event) => setNewAccountEmail(event.target.value)}
              placeholder="Email"
              type="email"
            />
            <input
              value={newAccountPassword}
              onChange={(event) => setNewAccountPassword(event.target.value)}
              placeholder="Mật khẩu"
              type="text"
            />
            <select
              value={newAccountRole}
              onChange={(event) => setNewAccountRole(event.target.value as Role)}
            >
              {allowedRoleOptions.map((role) => (
                <option key={role} value={role}>
                  {role}
                </option>
              ))}
            </select>
            <button className="primary-btn" type="submit">
              Tạo tài khoản
            </button>
          </form>
          {accountMessage ? <p className="helper-text">{accountMessage}</p> : null}
        </section>
      ) : null}

      {isSuperadmin || isLeader ? (
        <section className="composer-card">
          <h2>Quản lý tài khoản & mật khẩu</h2>

          {isSuperadmin ? (
            <form className="composer-grid" onSubmit={changeSuperadminPassword}>
              <input
                value={superadminCurrentPassword}
                onChange={(event) => setSuperadminCurrentPassword(event.target.value)}
                placeholder="Mật khẩu hiện tại"
                type="password"
              />
              <input
                value={superadminNewPassword}
                onChange={(event) => setSuperadminNewPassword(event.target.value)}
                placeholder="Mật khẩu mới"
                type="password"
              />
              <input
                value={superadminConfirmPassword}
                onChange={(event) => setSuperadminConfirmPassword(event.target.value)}
                placeholder="Xác nhận mật khẩu mới"
                type="password"
              />
              <button className="primary-btn" type="submit">
                Đổi mật khẩu superadmin
              </button>
            </form>
          ) : null}

          <div className="workspace-table-wrap account-table-wrap">
            <table className="workspace-table account-table">
              <thead>
                <tr>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Đặt mật khẩu mới</th>
                  <th>Hành động</th>
                </tr>
              </thead>
              <tbody>
                {manageableUsers.length === 0 ? (
                  <tr>
                    <td colSpan={4}>Không có tài khoản phù hợp để quản lý.</td>
                  </tr>
                ) : manageableUsers.map((user) => (
                  <tr key={user.id}>
                    <td>{user.email}</td>
                    <td>{user.role}</td>
                    <td>
                      <input
                        value={userPasswordDrafts[user.id] ?? ""}
                        onChange={(event) =>
                          setUserPasswordDrafts((prev) => ({
                            ...prev,
                            [user.id]: event.target.value,
                          }))
                        }
                        type="password"
                        placeholder="Nhập mật khẩu mới"
                      />
                    </td>
                    <td>
                      <div className="actions">
                        <button type="button" onClick={() => updateUserPassword(user.id)}>
                          Cập nhật mật khẩu
                        </button>
                        <button type="button" onClick={() => deleteAccount(user.id)}>
                          Xoá tài khoản
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {accountManageMessage ? <p className="helper-text">{accountManageMessage}</p> : null}
        </section>
      ) : null}

      {canCreateWorkspace ? (
        <section className="composer-card">
          <h2>Tạo workspace</h2>
          <form className="composer-grid workspace-create" onSubmit={createWorkspace}>
            <input
              value={workspaceName}
              onChange={(event) => setWorkspaceName(event.target.value)}
              placeholder="Tên workspace"
            />
            <button className="primary-btn" type="submit">
              + Tạo workspace
            </button>
          </form>
        </section>
      ) : null}

      {!selectedWorkspace ? (
        <section className="composer-card">
          <h2>Bảng workspace</h2>
          <div className="workspace-table-wrap">
            <table className="workspace-table">
              <thead>
                <tr>
                  <th>Tên workspace</th>
                  <th>Tổ trưởng</th>
                  <th>Thành viên</th>
                  <th>Hành động</th>
                </tr>
              </thead>
              <tbody>
                {accessibleWorkspaces.length === 0 ? (
                  <tr>
                    <td colSpan={4}>Chưa có workspace phù hợp quyền của bạn.</td>
                  </tr>
                ) : (
                  accessibleWorkspaces.map((workspace) => {
                    const leader = users.find((item) => item.id === workspace.leaderId);
                    return (
                      <tr key={workspace.id}>
                        <td>{workspace.name}</td>
                        <td>{leader?.email ?? "N/A"}</td>
                        <td>{workspace.memberIds.length}</td>
                        <td>
                          <button
                            className="ghost-btn"
                            type="button"
                            onClick={() => setSelectedWorkspaceId(workspace.id)}
                          >
                            Mở workspace
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        <>
          <section className="composer-card">
            <div className="workspace-head-row">
              <div>
                <h2>{selectedWorkspace.name}</h2>
                <p className="helper-text">Chia 4 phần: Task / Todo / Done / Note chung</p>
              </div>
              <button className="ghost-btn" type="button" onClick={() => setSelectedWorkspaceId(null)}>
                ← Quay lại bảng workspace
              </button>
            </div>

            {isLeaderInWorkspace(selectedWorkspace) ? (
              <div className="workspace-add-member workspace-add-member-popover-wrap">
                <button
                  className="primary-btn"
                  type="button"
                  onClick={() => {
                    setShowAddMemberPopover((prev) => {
                      const next = !prev;
                      if (!next) {
                        setAddMemberDraftIds([]);
                      }
                      return next;
                    });
                  }}
                >
                  + Thêm thành viên
                </button>
                {showAddMemberPopover ? (
                  <div className="workspace-add-member-popover">
                    {selectableMembers.length === 0 ? (
                      <p className="helper-text">Không còn thành viên để thêm.</p>
                    ) : selectableMembers.map((member) => (
                      <button
                        key={member.id}
                        type="button"
                        className={`member-picker-item ${addMemberDraftIds.includes(member.id) ? "selected" : ""}`}
                        onClick={() => toggleAddMemberDraft(member.id)}
                      >
                        {member.email}
                      </button>
                    ))}
                    <div className="workspace-add-member-popover-actions">
                      <button
                        type="button"
                        className="primary-btn"
                        onClick={addMembersToWorkspace}
                        disabled={addMemberDraftIds.length === 0}
                      >
                        Thêm
                      </button>
                      <button type="button" className="ghost-btn" onClick={cancelAddMemberPopover}>
                        Huỷ
                      </button>
                    </div>
                  </div>
                ) : null}
              </div>
            ) : null}
          </section>

          <section className="board-4">
            <article
              className="board-column"
              onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => onDropColumn(event, "task")}
            >
              <h3 className="column-title">
                Task
                <span className="title-hint" tabIndex={0}>
                  *
                  <span className="title-tooltip">Thêm task.</span>
                </span>
              </h3>

              <div className="task-list">
                {workspaceTasks
                  .filter((task) => task.status === "task")
                  .map((task) => {
                    const canManage =
                      isLeaderInWorkspace(selectedWorkspace) || task.creatorId === currentUser.id;
                    const canDrag = currentUser.role !== "member";
                    return (
                      <div
                        className="task-card"
                        key={task.id}
                        draggable={canDrag}
                        onDragStart={() => onDragStartTask(task)}
                      >
                        {editingTaskId === task.id ? (
                          <div className="stack-form">
                            <p className="field-label">Tên task</p>
                            <input value={editTitle} onChange={(event) => setEditTitle(event.target.value)} />
                            <p className="field-label">Chi tiết task</p>
                            <textarea
                              value={editDetail}
                              onChange={(event) => setEditDetail(event.target.value)}
                              rows={3}
                            />
                            <div className="actions">
                              <button type="button" onClick={() => saveEditTask(task.id)}>
                                Lưu
                              </button>
                              <button type="button" onClick={() => setEditingTaskId(null)}>
                                Huỷ
                              </button>
                            </div>
                          </div>
                        ) : (
                          <details className="task-card-collapse">
                            <summary>{task.title}</summary>
                            <div className="task-card-collapse-body">
                              {task.imageUrl ? (
                                <img src={task.imageUrl} alt={task.title} className="task-image" />
                              ) : null}
                              <p>{task.detail || "Không có chi tiết."}</p>
                              <div className="actions">
                                {canManage ? (
                                  <>
                                    <button type="button" onClick={() => startEditTask(task)}>
                                      Sửa
                                    </button>
                                    <button type="button" onClick={() => deleteTask(task.id)}>
                                      Xoá
                                    </button>
                                  </>
                                ) : null}
                              </div>
                            </div>
                          </details>
                        )}
                      </div>
                    );
                  })}
              </div>

              <button className="primary-btn add-task-bottom-btn" type="button" onClick={() => setShowTaskModal(true)}>
                + Thêm task
              </button>
            </article>

            <article
              className="board-column"
              onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => onDropColumn(event, "todo")}
            >
              <h3 className="column-title">
                Todo
                <span className="title-hint" tabIndex={0}>
                  *
                  <span className="title-tooltip">Task kéo vào Todo có thể thêm note và người làm.</span>
                </span>
              </h3>
              <div className="task-list">
                {workspaceTasks
                  .filter((task) => task.status === "todo")
                  .map((task) => (
                    <div
                      className="task-card"
                      key={task.id}
                      draggable
                      onDragStart={() => onDragStartTask(task)}
                    >
                      <details className="todo-task-collapse">
                        <summary>{task.title}</summary>
                        <div className="todo-task-body">
                          {task.imageUrl ? <img src={task.imageUrl} alt={task.title} className="task-image" /> : null}
                          <div className="todo-card-head">
                            <p>{task.detail || "Không có chi tiết."}</p>
                            <div className="by-popover-wrap" ref={byPopoverTaskId === task.id ? byPopoverRef : null}>
                              <button type="button" className="by-trigger-btn" onClick={() => openByPopover(task)}>
                                by
                              </button>
                              {byPopoverTaskId === task.id ? (
                                <div className="by-popover-panel">
                                  {workspaceUsers.map((user) => (
                                    <button
                                      key={user.id}
                                      type="button"
                                      className={`by-member-item ${byDraftIds.includes(user.id) ? "selected" : ""}`}
                                      onClick={() => toggleByMember(user.id)}
                                    >
                                      {user.email}
                                    </button>
                                  ))}
                                </div>
                              ) : null}
                            </div>
                          </div>

                          {task.reviewNote ? <p className="yellow-note">Yêu cầu sửa: {task.reviewNote}</p> : null}
                          {task.todoNote ? (
                            <details className="todo-note-collapse">
                              <summary>{getNoteTitle(task.todoNote)}</summary>
                              <p>{task.todoNote}</p>
                            </details>
                          ) : null}

                          <div className="note-editor-wrap">
                            <button type="button" onClick={() => openNoteEditor(task.id, task.todoNote)}>
                              Thêm note
                            </button>
                            {noteEditorTaskId === task.id ? (
                              <div className="note-editor-popover">
                                <textarea
                                  value={noteDraft}
                                  rows={3}
                                  placeholder="Nhập note todo"
                                  onChange={(event) => setNoteDraft(event.target.value)}
                                />
                                <div className="actions">
                                  <button type="button" onClick={() => saveTodoNote(task.id)}>
                                    Lưu note
                                  </button>
                                  <button type="button" onClick={() => setNoteEditorTaskId(null)}>
                                    Đóng
                                  </button>
                                </div>
                              </div>
                            ) : null}
                          </div>
                        </div>
                      </details>

                    </div>
                  ))}
              </div>
            </article>

            <article
              className="board-column"
              onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => onDropColumn(event, "done")}
            >
              <h3 className="column-title">
                Done
                <span className="title-hint" tabIndex={0}>
                  *
                  <span className="title-tooltip">Tổ trưởng có thể tích đã xem, hoặc kéo/trả về Todo kèm ghi chú màu vàng.</span>
                </span>
              </h3>
              <div className="task-list">
                {workspaceTasks
                  .filter((task) => task.status === "done")
                  .map((task) => (
                    <div
                      className="task-card"
                      key={task.id}
                      draggable
                      onDragStart={() => onDragStartTask(task)}
                    >
                      <details className="task-card-collapse">
                        <summary>{task.title}</summary>
                        <div className="task-card-collapse-body">
                          <p>{task.todoNote || "Chưa có note todo."}</p>
                          <p>
                            Người làm: {task.todoAssigneeIds.length === 0
                              ? "Chưa gán"
                              : users
                                .filter((user) => task.todoAssigneeIds.includes(user.id))
                                .map((user) => user.email)
                                .join(", ")}
                          </p>

                          {isLeaderInWorkspace(selectedWorkspace) ? (
                            <label className="checkbox-row">
                              <input
                                type="checkbox"
                                checked={task.doneChecked}
                                onChange={(event) =>
                                  setTasks((prev) =>
                                    prev.map((item) =>
                                      item.id === task.id ? { ...item, doneChecked: event.target.checked } : item,
                                    ),
                                  )
                                }
                              />
                              Đã xem
                            </label>
                          ) : null}
                        </div>
                      </details>

                    </div>
                  ))}
              </div>
            </article>

            <article className="board-column large-note-column">
              <h3>Chat chung</h3>
              <div className="shared-chat-box">
                <div className="shared-chat-messages">
                  {selectedWorkspace.notes.length === 0 ? (
                    <p className="helper-text">Chưa có note.</p>
                  ) : (
                    selectedWorkspace.notes.map((note) => {
                      const isMine = note.authorId === currentUser.id;
                      return (
                        <div
                          key={note.id}
                          className={`shared-chat-message ${isMine ? "mine" : "other"}`}
                        >
                          <strong>{users.find((item) => item.id === note.authorId)?.email ?? "Ẩn danh"}</strong>
                          <p>{note.content}</p>
                        </div>
                      );
                    })
                  )}
                </div>

                <form className="shared-chat-composer" onSubmit={addWorkspaceNote}>
                  <textarea
                    value={workspaceNoteText}
                    onChange={(event) => setWorkspaceNoteText(event.target.value)}
                    rows={3}
                    placeholder="Nhắn note chung cho workspace"
                  />
                  <button className="primary-btn shared-chat-send-btn" type="submit">
                    Gửi
                  </button>
                </form>
              </div>
            </article>
          </section>

          {showTaskModal ? (
            <section className="modal-overlay" role="dialog" aria-modal="true">
              <div className="modal-card">
                <h3>Thêm task</h3>
                <form className="stack-form" onSubmit={submitTaskFromModal}>
                  <p className="field-label">Tên task</p>
                  <input
                    value={newTaskTitle}
                    onChange={(event) => setNewTaskTitle(event.target.value)}
                    placeholder="Tên task"
                  />
                  <p className="field-label">Chi tiết task</p>
                  <textarea
                    value={newTaskDetail}
                    onChange={(event) => setNewTaskDetail(event.target.value)}
                    placeholder="Chi tiết task"
                    rows={4}
                  />

                  <div className="actions">
                    <button className="primary-btn" type="submit">
                      Thêm task
                    </button>
                    <button type="button" onClick={() => setShowTaskModal(false)}>
                      Đóng
                    </button>
                  </div>
                </form>
              </div>
            </section>
          ) : null}
        </>
      )}
    </main>
  );
}
