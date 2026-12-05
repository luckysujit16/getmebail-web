import { configureStore, createSlice, type PayloadAction } from "@reduxjs/toolkit";
import { useDispatch, useSelector } from "react-redux";

/**
 * Redux store for the admin panel's UI state:
 *  - toasts: the bottom-right messages after an action
 *  - saving: which inline forms are being saved right now (their buttons show "Saving…")
 * Data itself (lawyers, requests, …) still comes from the server, which re-renders the table in place after each save.
 */

export type ToastType = "success" | "error";
export type Toast = { id: number; type: ToastType; message: string };

const toastsSlice = createSlice({
  name: "toasts",
  initialState: [] as Toast[],
  reducers: {
    toastAdded: {
      reducer(state, action: PayloadAction<Toast>) {
        state.push(action.payload);
      },
      prepare(type: ToastType, message: string) {
        return { payload: { id: Date.now() + Math.random(), type, message } };
      },
    },
    toastDismissed(state, action: PayloadAction<number>) {
      return state.filter((t) => t.id !== action.payload);
    },
  },
});

const savingSlice = createSlice({
  name: "saving",
  initialState: {} as Record<string, true>,
  reducers: {
    savingStarted(state, action: PayloadAction<string>) {
      state[action.payload] = true;
    },
    savingFinished(state, action: PayloadAction<string>) {
      delete state[action.payload];
    },
  },
});

export const { toastAdded, toastDismissed } = toastsSlice.actions;
export const { savingStarted, savingFinished } = savingSlice.actions;

export const makeStore = () =>
  configureStore({
    reducer: { toasts: toastsSlice.reducer, saving: savingSlice.reducer },
  });

export type AdminStore = ReturnType<typeof makeStore>;
export type AdminState = ReturnType<AdminStore["getState"]>;
export type AdminDispatch = AdminStore["dispatch"];

export const useAdminDispatch = useDispatch.withTypes<AdminDispatch>();
export const useAdminSelector = useSelector.withTypes<AdminState>();
