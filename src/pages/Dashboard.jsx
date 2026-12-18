import DashboardWelcome from "../components/organisms/DashboardWelcome";
import DashboardStats from "../components/organisms/DashboardStats";
import DashboardEmployees from "../components/organisms/DashboardEmployees";
import DashboardQuickLinks from "../components/organisms/DashboardQuickLinks";
import { getEmployeeDirectoryStats } from "../utils/employeeDirectory";
import "../styles/dashboard.css";

function Dashboard({ currentUser, employees, employeesStatus }) {
  const firstName = currentUser?.name.trim().split(/\s+/)[0] || "welkom";
  const stats = employeesStatus === "ready" ? getEmployeeDirectoryStats(employees) : {};
  const featuredEmployees = employees;

  return (
    <section className="dashboard-page">
      <DashboardWelcome firstName={firstName} />
      <DashboardStats {...stats} withLinks />
      <div className="dashboard-content-grid">
        <DashboardEmployees employees={featuredEmployees} status={employeesStatus} />
        <DashboardQuickLinks />
      </div>
    </section>
  );
}

export default Dashboard;
