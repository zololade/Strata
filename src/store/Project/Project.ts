import type { EventBus } from "../../lib/EventBus/EventBus";
import type { EnqueuePersist } from "../../persistence/writeQueue";
import type { Result } from "../../types/command";
import type {
  NewProjectInput,
  ProjectInstance,
  ProjectUpdate,
  StoredType,
} from "../../types/Types";
import type { RemoveItemFn } from "../Item/Item";
import type { RemoveTaskFn } from "../Task/Task";

type Payload = {
  projectId: string;
  onPersistSuccess?: () => void;
};

class Project {
  id: string;
  title: string;
  overview: string;
  flag: string[] | null;
  createdAt: number;
  lastModified: number;

  constructor(param: NewProjectInput | ProjectInstance) {
    this.id = "id" in param ? param.id : crypto.randomUUID();
    this.title = param.title;
    this.overview = param.overview;
    this.flag = param.flag;
    this.createdAt = "createdAt" in param ? param.createdAt : Date.now();
    this.lastModified = "lastModified" in param ? param.lastModified : 0;
  }
}

function createProject(
  store: StoredType,
  enqueuePersist: EnqueuePersist,
  appBus: EventBus,
  payload: NewProjectInput,
): Result {
  const project = new Project(payload);

  enqueuePersist({
    store: "projects",
    action: "put",
    payload: project,
    onSuccess: () => {
      store.projects.set(project.id, project);
      appBus.publish("project:created", project.id);
    },
  });

  return { type: "createdProject", id: project.id };
}

function removeProject(
  store: StoredType,
  enqueuePersist: EnqueuePersist,
  payload: Payload,
  removeTask: RemoveTaskFn,
  removeItem: RemoveItemFn,
): Result {
  const { projectId } = payload;

  //remove project
  enqueuePersist({
    store: "projects",
    action: "delete",
    id: projectId,
    onSuccess: () => {
      store.projects.delete(projectId);
      const tasks = [...store.tasks.values()].filter((val) => val.projectId === projectId);
      tasks.forEach((val) => removeTask(store, enqueuePersist, { taskId: val.id }, removeItem));
      if (payload.onPersistSuccess) payload.onPersistSuccess();
    },
  });

  return { type: "removedProject", id: projectId };
}

function updateProject(
  store: StoredType,
  enqueuePersist: EnqueuePersist,
  appBus: EventBus,
  projectId: string,
  payload: ProjectUpdate,
): Result {
  //get the project then edit
  const project = store.projects.get(projectId);
  if (!project) return { type: "notFound", entity: "project" };

  if (payload.title !== undefined) {
    project.title = payload.title;
  }
  if (payload.overview !== undefined) {
    project.overview = payload.overview;
  }
  if (payload.flag !== undefined) {
    const flag = new Set(project.flag);
    if (flag.has(payload.flag)) {
      flag.delete(payload.flag);
    } else {
      flag.add(payload.flag);
    }
    project.flag = [...flag];
  }
  project.lastModified = Date.now();

  enqueuePersist({
    store: "projects",
    action: "put",
    payload: project,
    onSuccess: () => {
      store.projects.set(project.id, project);
      if (payload.title !== undefined) {
        appBus.publish("project:title-updated", { id: projectId, title: project.title });
      }
      if (payload.onPersistSuccess) payload.onPersistSuccess();
    },
  });

  return { type: "updatedProject", id: projectId };
}

export { createProject, Project, removeProject, updateProject };
