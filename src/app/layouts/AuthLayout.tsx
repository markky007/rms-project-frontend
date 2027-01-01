import React from "react";
import { Outlet, Navigate } from "react-router-dom";
import { useAuth } from "../providers/AuthContext";

export const AuthLayout: React.FC = () => {
  const { isAuthenticated } = useAuth();

  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  return (
    <div className="w-full min-h-screen bg-surface flex items-center justify-center p-4">
      <div className="w-full max-w-[28rem]">
        <Outlet />
      </div>
    </div>
  );
};

export default AuthLayout;
