// domHandlers factories
import { buildHandlersRegistry } from "../handlers/registry";
import { createPersistence } from "../persistence";
import { buildStoreSelectors, createDispatch, createReducer, createSnapshot } from "../store";
// bootstrap/init.ts
import { initializeEvents, type HandlersByEvent } from "../ui/eventDelegation";
import { createTaskReactions } from "../ui/reactions/taskReaction";
import { createAppShell } from "../ui/views/home";
import { appBus, initializeServices } from "./initializers/eventInit";

async function init() {
  const rootEl = (document.querySelector("#app") ?? false) as HTMLElement | null;

  try {
    if (!rootEl) throw new Error("root not found");
    const persistence = createPersistence();
    const { projectActions, taskActions, itemActions, enqueuePersist, rehydrate } = persistence;
    const { store, bind } = createSnapshot(rehydrate);
    const selectors = buildStoreSelectors(store);
    const loadState = {
      projects: await projectActions.getAll(),
      tasks: await taskActions.getAll(),
      items: await itemActions.getAll(),
    };
    const ui = createAppShell(selectors, appBus);
    const reducer = createReducer(enqueuePersist, appBus);
    const dispatch = createDispatch(store, reducer);
    const taskReactions = createTaskReactions({
      selectors,
      getCurrProjId: ui.getCurrProjId,
    });
    const handlers: HandlersByEvent = buildHandlersRegistry(dispatch, ui, appBus);

    bind(loadState);
    initializeServices(selectors, ui, taskReactions);
    await ui.appShell();
    initializeEvents(handlers, rootEl);
  } catch (error) {
    console.error("App initialization failed:", error);
    const wall = !rootEl
      ? document.body.appendChild(Object.assign(document.createElement("div"), { id: "app" }))
      : rootEl;
    const wallMsg = "Oops! Something went wrong loading the app.";
    wall.textContent = wallMsg;
  }
}

export { init };
