import React from "react";
import { Outlet, Navigate } from "react-router-dom";
import { useAuth } from "../providers/AuthContext";
import { LoadingStatus } from "../../components/primitives/Skeleton";

export const AuthLayout: React.FC = () => {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="w-full min-h-screen bg-surface flex items-center justify-center p-4">
        <LoadingStatus label="กำลังตรวจสอบข้อมูลผู้ใช้งาน" />
        <div aria-hidden="true" className="w-full max-w-[28rem] bg-white rounded-lg border border-border-subtle shadow-low p-6 flex flex-col gap-6">
          <div className="flex flex-col items-center gap-2">
            <div className="skeleton h-14 w-14 rounded-lg" />
            <div className="skeleton h-6 w-40" />
            <div className="skeleton h-4 w-56" />
          </div>
          <div className="flex flex-col gap-4">
            <div className="skeleton h-[68px]" />
            <div className="skeleton h-[68px]" />
            <div className="skeleton h-11 mt-2 rounded-md" />
          </div>
        </div>
      </div>
    );
  }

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
