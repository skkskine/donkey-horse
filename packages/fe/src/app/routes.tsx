import { createBrowserRouter } from "react-router-dom";
import Homepage from "../features/homepage/Homepage";
import HandleEvent from "../features/handle-event/HandleEvent";
import App from "./App";
import { Login } from "../features/admin/Login";
import { Register } from "../features/admin/Register";
import { ProtectedRoute } from "../features/admin/ProtectedRoute";
import Invite from "../features/invite/Invite";
import Account from "../features/account/Account";
import Contacts from "../features/contacts/Contacts";
import NotFound from "../features/not-found/NotFound";
import ForgotPassword from "../features/forgot-password/ForgotPassoword";
import PasswordReset from "../features/password-reset/PasswordReset";
import Archive from "../features/archive/Archive";

export const router = createBrowserRouter([
  {
    path: "/",
    element: <App />,
    children: [
      { path: "/", element: <Homepage /> },
      { path: "/login", element: <Login /> },
      {
        path: "/register",
        element: <Register />,
      },
      { path: "/register/:invitationid", element: <Register /> },
      {
        path: "/add-event",
        element: (
          <ProtectedRoute>
            <HandleEvent type="add" />
          </ProtectedRoute>
        ),
      },
      {
        path: "/edit-event/:id",
        element: (
          <ProtectedRoute>
            <HandleEvent type="edit" />
          </ProtectedRoute>
        ),
      },
      {
        path: "/invite",
        element: (
          <ProtectedRoute>
            <Invite />
          </ProtectedRoute>
        ),
      },
      {
        path: "/account",
        element: (
          <ProtectedRoute>
            <Account />
          </ProtectedRoute>
        ),
      },
      {
        path: "/forgot-password",
        element: <ForgotPassword />,
      },
      {
        path: "/reset-password",
        element: <PasswordReset />,
      },
      { path: "/archive", element: <Archive /> },
      {
        path: "/go-foss",
        // loaded on demand, so the markdown renderer stays out of the main bundle
        lazy: () =>
          import("../features/go-foss/GoFoss").then((m) => ({
            Component: m.default,
          })),
      },
      {
        path: "/contacts",
        element: <Contacts />,
      },
      { path: "*", element: <NotFound></NotFound> },
    ],
  },
]);
