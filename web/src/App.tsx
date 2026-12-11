import { useEffect, useState, type FormEvent } from 'react';
import { ChangePasswordModal, ForgotResetPasswordView } from './components/security/PasswordRecoveryViews';
import { AcceptInvitationView } from './components/security/AcceptInvitationView';
import {
  login,
  getMemberships,
  switchTenant,
  logout,
  hasRole,
  hasPermission,
  completeInvitationAcceptance,
  type AuthResponse,
  type TenantMembership,
} from './services/authService';
import {
  getEmployees,
  createEmployee,
  getEmployeeById,
  updateEmployee,
  getBranches,
  getDepartments,
  getEmployeeStats,
  activateEmployee,
  deactivateEmployee,
  getEmployeeDocuments,
  uploadEmployeeDocument,
  downloadEmployeeDocument,
  getEmployeeHistory,
  type Employee,
  type CreateEmployeeRequest,
  type UpdateEmployeeRequest,
  type OrganizationOption,
  type EmployeeStats,
  type EmployeeDocument,
  type EmployeeAuditLog,
} from './services/employeeService';
import {
  getTodayAttendance,
  getAttendanceHistory,
  checkIn,
  checkOut,
  type AttendanceResponseDto,
  type AttendancePage,
} from './services/attendanceService';
import './App.css';
import ShiftManagement from './ShiftManagement';
import PayrollManagement from './payroll/PayrollManagement';
import { CompanySettingsModal } from './components/company/CompanySettingsModal';
import { BranchDepartmentView } from './components/company/BranchDepartmentView';
import { MemberManagementView } from './components/company/MemberManagementView';
import { RoleManagementView } from './components/rbac/RoleManagementView';
import { MySalaryAdvancesView, AdminSalaryAdvancesView } from './components/salaryAdvance';
import AdvancedAttendance from './components/advancedAttendance/AdvancedAttendance';
import NotificationInbox from './components/notifications/NotificationInbox';
import { ReportsHome } from './components/reports/ReportsHome';
import MyLeave from './components/ess/MyLeave';
import MyPayslip from './components/ess/MyPayslip';
import Recruitment from './components/recruitment/Recruitment';
import Performance from './components/performance/Performance';
import Subscription from './components/subscription/Subscription';
import HrAnalyticsDashboard from './components/analytics/HrAnalyticsDashboard';
import SecuritySettingsView from './components/security/SecuritySettingsView';
import Portal from './components/portal/Portal';
import { MyExpensesView, AdminExpensesView } from './components/expenses';
import { MyReimbursementsView, AdminReimbursementsView } from './components/reimbursements';
import { MyProfile } from './components/ess/MyProfile';
import { MyAttendance } from './components/ess/MyAttendance';
import DashboardOverview from './components/dashboard/DashboardOverview';
import EmployeeDetailView from './components/employees/EmployeeDetailView';
import AttendanceView from './components/attendance/AttendanceView';
import NotificationBell from './components/NotificationBell';
import { downloadCsv } from './utils/csvExport';

function App() {
  const [token, setToken] = useState(() => localStorage.getItem('accessToken'));
  const [tenantId, setTenantId] = useState(() => localStorage.getItem('activeTenantId'));
  const [tenantName, setTenantName] = useState(() => localStorage.getItem('activeTenantName') || '');
  const [memberships, setMemberships] = useState<TenantMembership[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null);
  const [editingEmployee, setEditingEmployee] = useState(false);
  const [editForm, setEditForm] = useState<UpdateEmployeeRequest | null>(null);
  const [branches, setBranches] = useState<OrganizationOption[]>([]);
  const [departments, setDepartments] = useState<OrganizationOption[]>([]);
  const [loadingOptions, setLoadingOptions] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [currentPage, setCurrentPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [totalEmployees, setTotalEmployees] = useState(0);
  const [stats, setStats] = useState<EmployeeStats | null>(null);

  // Profile Sub-features
  const [todayAttendance, setTodayAttendance] = useState<AttendanceResponseDto | null>(null);
  const [attendanceLoading, setAttendanceLoading] = useState(false);
  const [attendanceError, setAttendanceError] = useState('');
  const [historyData, setHistoryData] = useState<AttendancePage | null>(null);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [documents, setDocuments] = useState<EmployeeDocument[]>([]);
  const [history, setHistory] = useState<EmployeeAuditLog[]>([]);
  const [uploadDocType, setUploadDocType] = useState('RESUME');
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [docLoading, setDocLoading] = useState(false);
  const [actionSuccess, setActionSuccess] = useState('');

  const [branchFilter, setBranchFilter] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [companySettingsModalOpen, setCompanySettingsModalOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [essTab, setEssTab] = useState<'profile' | 'attendance' | 'leave' | 'payslips'>('profile');

  // State for screen navigation
  type Screen =
    | 'login'
    | 'companies'
    | 'dashboard'
    | 'attendance'
    | 'shifts'
    | 'payroll'
    | 'salary-advances'
    | 'salary-advance-approvals'
    | 'expenses'
    | 'expense-approvals'
    | 'reimbursements'
    | 'reimbursement-approvals'
    | 'company'
    | 'members'
    | 'roles'
    | 'ess'
    | 'advanced-attendance'
    | 'reports'
    | 'notifications'
    | 'recruitment'
    | 'performance'
    | 'subscription'
    | 'portal'
    | 'analytics'
    | 'security';
  const [screen, setScreen] = useState<Screen>(token && tenantId ? 'dashboard' : 'login');
  const [showForgotPassword, setShowForgotPassword] = useState(false);
  const [showAcceptInvitation, setShowAcceptInvitation] = useState(
    () => window.location.pathname === '/accept-invitation'
  );
  const [initialInviteToken] = useState(
    () => new URLSearchParams(window.location.search).get('token') ?? ''
  );
  const [showChangePassword, setShowChangePassword] = useState(false);
  // Set only after an invitation was accepted, so a failed membership refresh can
  // be retried without sending the single-use invitation token again.
  const [acceptedInvitationTenantId, setAcceptedInvitationTenantId] = useState<string | null>(null);

  const adminRoles = ['ADMIN', 'COMPANY_ADMIN', 'HR_MANAGER', 'SUPER_ADMIN'];
  const activeTenantRoles: string[] =
    memberships.find(m => m.tenantId === tenantId)?.roles || [];
  const isHrOrAdmin =
    hasRole(adminRoles) ||
    memberships.some(m => m.tenantId === tenantId && m.roles?.some(r => adminRoles.includes(r)));
  // Attendance pagination
  const [attHistoryPage, setAttHistoryPage] = useState(0);
  const [punchLoading, setPunchLoading] = useState(false);
  const [attendanceSuccess, setAttendanceSuccess] = useState('');

  // GPS Attendance State
  const [gpsLoading, setGpsLoading] = useState(false);

  const [form, setForm] = useState<CreateEmployeeRequest>({
    firstName: '',
    lastName: '',
    joiningDate: '',
    designation: '',
    employmentType: 'FULL_TIME',
    createAccountInvitation: false,
  });

  async function loadEmployees(
    query = search,
    page = 0,
    filters = {
      branchId: branchFilter,
      departmentId: departmentFilter,
      employmentStatus: statusFilter,
    }
  ) {
    try {
      setLoading(true);
      setError('');

      const response = await getEmployees(query, page, 10, {
        branchId: filters.branchId || undefined,
        departmentId: filters.departmentId || undefined,
        employmentStatus: filters.employmentStatus || undefined,
      });

      if (!response.success) {
        throw new Error(response.message);
      }

      const data = response.data;

      setEmployees(data.content || []);
      setCurrentPage(data.number ?? 0);
      setTotalPages(data.totalPages ?? 0);
      setTotalEmployees(data.totalElements ?? 0);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load employees');
    } finally {
      setLoading(false);
    }
  }

  async function loadDashboardStats() {
    try {
      const response = await getEmployeeStats();
      if (response.success && response.data) {
        setStats(response.data);
      }
    } catch {
      // ignore
    }
  }

  async function loadOrganizationOptions() {
    try {
      setLoadingOptions(true);

      const [branchResponse, departmentResponse] = await Promise.all([
        getBranches(),
        getDepartments(),
      ]);

      if (!branchResponse.success) {
        throw new Error(branchResponse.message || 'Unable to load branches');
      }

      if (!departmentResponse.success) {
        throw new Error(departmentResponse.message || 'Unable to load departments');
      }

      setBranches(branchResponse.data || []);
      setDepartments(departmentResponse.data || []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to load branch and department options'
      );
    } finally {
      setLoadingOptions(false);
    }
  }

  useEffect(() => {
    if (token && tenantId) {
      loadEmployees();
      loadDashboardStats();
      loadOrganizationOptions();
      getMemberships().then(setMemberships).catch(() => {});
    }
  }, []);

  async function handleLogin(event: FormEvent) {
    event.preventDefault();
    setError('');

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setError('Email and password are required.');
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }

    setLoading(true);

    try {
      const result = await login(trimmedEmail, password);
      setToken(result.accessToken);

      if (result.activeTenantId) {
        localStorage.setItem('activeTenantId', result.activeTenantId);
        localStorage.setItem('activeTenantName', result.activeTenantName || '');
        setTenantId(result.activeTenantId);
        setTenantName(result.activeTenantName || '');
        setScreen('dashboard');
        await loadEmployees();
      } else {
        const list = await getMemberships();
        setMemberships(list);

        if (list.length === 1) {
          await chooseCompany(list[0].tenantId);
        } else if (list.length > 1) {
          setScreen('companies');
        } else {
          setError('Your account is not linked to a company yet. Please create a company first.');
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setLoading(false);
    }
  }

  async function chooseCompany(id: string) {
    if (!id) return;
    setLoading(true);
    setError('');

    try {
      const result = await switchTenant(id);
      setToken(result.accessToken);
      setTenantId(result.activeTenantId);
      setTenantName(result.activeTenantName || '');

      if (result.activeTenantId) {
        localStorage.setItem('activeTenantId', result.activeTenantId);
      }
      localStorage.setItem('activeTenantName', result.activeTenantName || '');

      setScreen('dashboard');
      await loadEmployees();
      await loadOrganizationOptions();
      getMemberships().then(setMemberships).catch(() => {});
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Company selection failed');
    } finally {
      setLoading(false);
    }
  }

  async function handleInvitationAccepted(invitationTenantId?: string) {
    setError('');

    if (!invitationTenantId) {
      setAcceptedInvitationTenantId(null);
      setShowAcceptInvitation(false);
      setError('The invited company could not be determined. Please reopen the invitation link.');
      setScreen('login');
      return;
    }

    // Remember the accepted invitation so a failed refresh can be retried
    // without sending the already-used invitation token again.
    setAcceptedInvitationTenantId(invitationTenantId);
    setLoading(true);

    try {
      const { memberships: refreshedMemberships, session } =
        await completeInvitationAcceptance(invitationTenantId);
      setMemberships(refreshedMemberships);
      setAcceptedInvitationTenantId(null);
      setToken(session.accessToken);
      setTenantId(session.activeTenantId);
      setTenantName(session.activeTenantName || '');
      if (session.activeTenantId) {
        localStorage.setItem('activeTenantId', session.activeTenantId);
      }
      localStorage.setItem('activeTenantName', session.activeTenantName || '');
      setScreen('dashboard');
      await loadEmployees();
      await loadOrganizationOptions();
      setShowAcceptInvitation(false);
      if (window.location.pathname === '/accept-invitation') {
        window.history.replaceState({}, '', '/');
      }
    } catch (err) {
      // Intentionally keep acceptedInvitationTenantId set for the retry action.
      setShowAcceptInvitation(false);
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load the invited company. Please retry company access.'
      );
      setScreen('login');
    } finally {
      setLoading(false);
    }
  }

  function handleSearchSubmit(event: FormEvent) {
    event.preventDefault();
    setCurrentPage(0);
    loadEmployees(search, 0, {
      branchId: branchFilter,
      departmentId: departmentFilter,
      employmentStatus: statusFilter,
    });
  }

  function handleBranchFilterChange(value: string) {
    setBranchFilter(value);
    setCurrentPage(0);
    loadEmployees(search, 0, {
      branchId: value,
      departmentId: departmentFilter,
      employmentStatus: statusFilter,
    });
  }

  function handleDepartmentFilterChange(value: string) {
    setDepartmentFilter(value);
    setCurrentPage(0);
    loadEmployees(search, 0, {
      branchId: branchFilter,
      departmentId: value,
      employmentStatus: statusFilter,
    });
  }

  function handleStatusFilterChange(value: string) {
    setStatusFilter(value);
    setCurrentPage(0);
    loadEmployees(search, 0, {
      branchId: branchFilter,
      departmentId: departmentFilter,
      employmentStatus: value,
    });
  }

  function handlePageChange(newPage: number) {
    if (newPage < 0 || newPage >= totalPages || loading) return;
    loadEmployees(search, newPage, {
      branchId: branchFilter,
      departmentId: departmentFilter,
      employmentStatus: statusFilter,
    });
  }

  async function handleCreateEmployee(event: FormEvent) {
    event.preventDefault();

    // Frontend validation
    if (!form.firstName.trim()) {
      setError('First name is required');
      return;
    }
    if (!form.lastName.trim()) {
      setError('Last name is required');
      return;
    }
    if (!form.designation.trim()) {
      setError('Designation is required');
      return;
    }
    if (!form.joiningDate) {
      setError('Joining date is required');
      return;
    }
    if (form.workEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.workEmail.trim())) {
      setError('Please provide a valid work email address');
      return;
    }
    if (form.phone && !/^[0-9+\-\s()]{7,20}$/.test(form.phone.trim())) {
      setError('Please provide a valid phone number (digits and optional +)');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const response = await createEmployee(form);
      if (!response.success) throw new Error(response.message);

      setShowForm(false);
      setForm({
        firstName: '',
        lastName: '',
        joiningDate: '',
        designation: '',
        employmentType: 'FULL_TIME',
        createAccountInvitation: false,
      });
      await loadEmployees(search);
      await loadDashboardStats();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create employee');
    } finally {
      setLoading(false);
    }
  }

  async function openEmployeeProfile(id: string) {
    try {
      setLoading(true);
      setError('');
      setActionSuccess('');

      const response = await getEmployeeById(id);

      if (!response.success) {
        throw new Error(response.message);
      }

      setSelectedEmployee(response.data);
      setEditingEmployee(false);

      // Load documents and audit history in parallel
      loadEmployeeDocs(id);
      loadEmployeeHist(id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load employee');
    } finally {
      setLoading(false);
    }
  }

  async function loadEmployeeDocs(empId: string) {
    try {
      const res = await getEmployeeDocuments(empId);
      if (res.success && res.data) {
        setDocuments(res.data);
      }
    } catch { }
  }

  async function loadEmployeeHist(empId: string) {
    try {
      const res = await getEmployeeHistory(empId);
      if (res.success && res.data) {
        setHistory(res.data);
      }
    } catch { }
  }

  async function handleToggleStatus(empId: string, currentStatus: string) {
    try {
      setLoading(true);
      setError('');
      setActionSuccess('');

      const isCurrentlyActive = currentStatus === 'ACTIVE';
      const response = isCurrentlyActive
        ? await deactivateEmployee(empId)
        : await activateEmployee(empId);

      if (!response.success) throw new Error(response.message);

      setSelectedEmployee(response.data);
      setActionSuccess(
        isCurrentlyActive
          ? 'Employee successfully deactivated.'
          : 'Employee successfully activated.'
      );

      await loadEmployeeHist(empId);
      await loadEmployees(search);
      await loadDashboardStats();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update employee status');
    } finally {
      setLoading(false);
    }
  }

  async function handleUploadDocument(e: FormEvent) {
    e.preventDefault();
    if (!selectedEmployee || !uploadFile || docLoading) return;

    // Validate size (5 MB)
    const MAX_SIZE = 5 * 1024 * 1024;
    if (uploadFile.size > MAX_SIZE) {
      setError('File size exceeds the 5 MB limit');
      return;
    }

    // Validate extension
    const allowedExtensions = ['pdf', 'jpg', 'jpeg', 'png'];
    const parts = uploadFile.name.split('.');
    const ext = parts.length > 1 ? parts.pop()?.toLowerCase() : '';
    if (!ext || !allowedExtensions.includes(ext)) {
      setError('Only PDF, JPG, JPEG, and PNG files are allowed');
      return;
    }

    try {
      setDocLoading(true);
      setError('');
      setActionSuccess('');

      const res = await uploadEmployeeDocument(selectedEmployee.id, uploadFile, uploadDocType);
      if (!res.success) throw new Error(res.message);

      setActionSuccess('Document uploaded successfully.');
      setUploadFile(null);
      await loadEmployeeDocs(selectedEmployee.id);
      await loadEmployeeHist(selectedEmployee.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to upload document');
    } finally {
      setDocLoading(false);
    }
  }

  async function handleDownloadDocument(docId: string, fileName: string) {
    if (!selectedEmployee) return;
    try {
      await downloadEmployeeDocument(selectedEmployee.id, docId, fileName);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to download document');
    }
  }

  async function startEditingEmployee(id?: string) {
    const targetId = typeof id === 'string' ? id : selectedEmployee?.id;
    if (!targetId) return;

    try {
      setLoading(true);
      setError('');
      const response = await getEmployeeById(targetId);
      if (!response.success) {
        throw new Error(response.message);
      }
      const emp = response.data;
      setSelectedEmployee(emp);

      setEditForm({
        firstName: emp.firstName || '',
        middleName: emp.middleName || '',
        lastName: emp.lastName || '',
        dateOfBirth: emp.dateOfBirth || undefined,
        gender: emp.gender || '',
        personalEmail: emp.personalEmail || '',
        workEmail: emp.workEmail || '',
        phone: emp.phone || '',
        address: emp.address || '',
        profilePhotoUrl: emp.profilePhotoUrl || '',
        employmentType: emp.employmentType || 'FULL_TIME',
        designation: emp.designation || '',
        branchId: emp.branchId || undefined,
        departmentId: emp.departmentId || undefined,
        reportingManagerId: emp.reportingManagerId || undefined,
        probationEndDate: emp.probationEndDate || undefined,
        emergencyContactName: emp.emergencyContactName || '',
        emergencyContactRelation: emp.emergencyContactRelation || '',
        emergencyContactPhone: emp.emergencyContactPhone || '',
      });

      setEditingEmployee(true);
      loadOrganizationOptions();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load employee for editing');
    } finally {
      setLoading(false);
    }
  }

  async function handleUpdateEmployee(event: FormEvent) {
    event.preventDefault();

    if (!selectedEmployee || !editForm) return;

    if (!editForm.firstName.trim()) {
      setError('First name is required');
      return;
    }
    if (!editForm.lastName.trim()) {
      setError('Last name is required');
      return;
    }
    if (editForm.workEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(editForm.workEmail.trim())) {
      setError('Please provide a valid work email address');
      return;
    }
    if (editForm.phone && !/^[0-9+\-\s()]{7,20}$/.test(editForm.phone.trim())) {
      setError('Please provide a valid phone number');
      return;
    }

    try {
      setLoading(true);
      setError('');
      setActionSuccess('');

      const response = await updateEmployee(selectedEmployee.id, editForm);

      if (!response.success) {
        throw new Error(response.message);
      }

      setSelectedEmployee(response.data);
      setEditingEmployee(false);
      setActionSuccess('Employee profile updated successfully.');

      await loadEmployeeHist(selectedEmployee.id);
      await loadEmployees(search);
      await loadDashboardStats();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update employee');
    } finally {
      setLoading(false);
    }
  }

  function updateEditField(
    field: keyof UpdateEmployeeRequest,
    value: string
  ) {
    setEditForm(previous =>
      previous ? { ...previous, [field]: value } : previous
    );
  }

  function handleLogout() {
    logout();
    localStorage.removeItem('activeTenantId');
    localStorage.removeItem('activeTenantName');
    setToken(null);
    setTenantId(null);
    setTenantName('');
    setEmployees([]);
    setError('');
    setAcceptedInvitationTenantId(null);
    setScreen('login');
  }

  // --- Attendance Functions ---

  async function loadTodayAttendance() {
    try {
      setAttendanceLoading(true);
      setAttendanceError('');
      const res = await getTodayAttendance();
      if (res.success) {
        setTodayAttendance(res.data || null);
      }
    } catch (err) {
      setAttendanceError(err instanceof Error ? err.message : "Failed to load today's attendance");
    } finally {
      setAttendanceLoading(false);
    }
  }

  async function loadAttendanceHistory(page = 0) {
    try {
      setHistoryLoading(true);
      const res = await getAttendanceHistory(page, 20);
      if (res.success && res.data) {
        setHistoryData(res.data);
        setAttHistoryPage(res.data.number ?? page);
      }
    } catch (err) {
      setAttendanceError(err instanceof Error ? err.message : 'Failed to load attendance history');
    } finally {
      setHistoryLoading(false);
    }
  }

  // --- GPS Location Capture Helper ---
  function getFreshBrowserCoordinates(): Promise<GeolocationPosition> {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(new Error('Geolocation is not supported by your browser'));
        return;
      }

      setGpsLoading(true);

      const options: PositionOptions = {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 0, // Never use stale cached coordinates
      };

      let bestPos: GeolocationPosition | null = null;
      let settled = false;
      let watchId: number | null = null;
      let settleTimer: number | null = null;

      const finish = (pos: GeolocationPosition) => {
        if (settled) return;
        settled = true;
        if (watchId !== null) navigator.geolocation.clearWatch(watchId);
        if (settleTimer !== null) window.clearTimeout(settleTimer);
        setGpsLoading(false);
        resolve(pos);
      };

      const fail = (err: GeolocationPositionError) => {
        if (settled) return;
        settled = true;
        if (watchId !== null) navigator.geolocation.clearWatch(watchId);
        if (settleTimer !== null) window.clearTimeout(settleTimer);
        setGpsLoading(false);
        if (err.code === err.PERMISSION_DENIED) {
          reject(new Error('Location permission denied. Please enable location access in browser settings to punch attendance.'));
        } else if (err.code === err.POSITION_UNAVAILABLE) {
          reject(new Error('GPS location unavailable. Please check that location services or GPS are turned on.'));
        } else if (err.code === err.TIMEOUT) {
          reject(new Error('GPS location request timed out. Please ensure good signal coverage and try again.'));
        } else {
          reject(new Error(err.message || 'Unable to retrieve current GPS location.'));
        }
      };

      watchId = navigator.geolocation.watchPosition(
        (pos) => {
          if (!bestPos || pos.coords.accuracy < bestPos.coords.accuracy) {
            bestPos = pos;
          }
          if (pos.coords.accuracy <= 100) {
            finish(pos);
          } else if (settleTimer === null) {
            // Wait briefly for a refined high-accuracy fix before returning the best reading
            settleTimer = window.setTimeout(() => {
              if (bestPos) finish(bestPos);
            }, 4000);
          }
        },
        (err) => {
          if (bestPos) {
            finish(bestPos);
          } else {
            fail(err);
          }
        },
        options
      );
    });
  }

  async function handleCheckIn() {
    if (punchLoading || gpsLoading) return;
    try {
      setPunchLoading(true);
      setAttendanceError('');
      setAttendanceSuccess('');

      // 1. Capture fresh GPS location
      const pos = await getFreshBrowserCoordinates();

      // 2. Validate coordinates range and accuracy upfront
      const lat = pos.coords.latitude;
      const lon = pos.coords.longitude;
      const accuracy = pos.coords.accuracy;

      if (lat < -90 || lat > 90 || lon < -180 || lon > 180) {
        throw new Error('Invalid GPS coordinates detected from device.');
      }

      if (accuracy > 100) {
        throw new Error(`GPS accuracy is insufficient (${Math.round(accuracy)}m). Maximum allowed is 100m. Please move to an open area.`);
      }

      // 3. Dispatch to backend API
      const res = await checkIn({
        latitude: lat,
        longitude: lon,
        accuracyMeters: accuracy,
        deviceInfo: typeof navigator !== 'undefined' ? navigator.userAgent : undefined,
      });

      if (res.success) {
        setTodayAttendance(res.data);
        setAttendanceSuccess('Check-in successful!');
        loadAttendanceHistory(0);
      } else {
        setAttendanceError(res.message || 'Check-in failed');
      }
    } catch (err) {
      setAttendanceError(err instanceof Error ? err.message : 'Check-in failed');
    } finally {
      setPunchLoading(false);
      setGpsLoading(false);
    }
  }

  async function handleCheckOut() {
    if (punchLoading || gpsLoading) return;
    try {
      setPunchLoading(true);
      setAttendanceError('');
      setAttendanceSuccess('');

      // 1. Capture fresh GPS location
      const pos = await getFreshBrowserCoordinates();

      // 2. Validate coordinates range and accuracy upfront
      const lat = pos.coords.latitude;
      const lon = pos.coords.longitude;
      const accuracy = pos.coords.accuracy;

      if (lat < -90 || lat > 90 || lon < -180 || lon > 180) {
        throw new Error('Invalid GPS coordinates detected from device.');
      }

      if (accuracy > 100) {
        throw new Error(`GPS accuracy is insufficient (${Math.round(accuracy)}m). Maximum allowed is 100m. Please move to an open area.`);
      }

      // 3. Dispatch to backend API
      const res = await checkOut({
        latitude: lat,
        longitude: lon,
        accuracyMeters: accuracy,
        deviceInfo: typeof navigator !== 'undefined' ? navigator.userAgent : undefined,
      });

      if (res.success) {
        setTodayAttendance(res.data);
        setAttendanceSuccess('Check-out successful!');
        loadAttendanceHistory(0);
      } else {
        setAttendanceError(res.message || 'Check-out failed');
      }
    } catch (err) {
      setAttendanceError(err instanceof Error ? err.message : 'Check-out failed');
    } finally {
      setPunchLoading(false);
      setGpsLoading(false);
    }
  }

  function selectScreen(next: Screen) {
    setScreen(next);
    setMobileNavOpen(false);
  }

  function navigateToAttendance() {
    selectScreen('attendance');
    setSelectedEmployee(null);
    setAttendanceError('');
    setAttendanceSuccess('');
    loadTodayAttendance();
    loadAttendanceHistory(0);
  }

  const updateField = (field: keyof CreateEmployeeRequest, value: string | boolean) => {
    setForm(previous => ({ ...previous, [field]: value }));
  };
  const filteredDepartments = departments.filter(
    department =>
      !form.branchId ||
      !department.branchId ||
      department.branchId === form.branchId
  );

  if (showAcceptInvitation) {
    return (
      <AcceptInvitationView
        initialToken={initialInviteToken}
        onBackToLogin={() => {
          setShowAcceptInvitation(false);
          setError('');
          if (window.location.pathname === '/accept-invitation') {
            window.history.replaceState({}, '', '/');
          }
        }}
        onAuthenticated={(session: AuthResponse) => {
          setToken(session.accessToken);
        }}
        onAcceptanceComplete={(tenantId?: string) => {
          void handleInvitationAccepted(tenantId);
        }}
        onSignOut={handleLogout}
      />
    );
  }

  if (screen === 'login' && showForgotPassword) {
    return (
      <ForgotResetPasswordView
        onBackToLogin={() => {
          setShowForgotPassword(false);
          setError('');
        }}
      />
    );
  }

  if (screen === 'login') {
    return (
      <div className="auth-page">
        <form className="auth-card" onSubmit={handleLogin}>
          <div className="brand auth-brand">HRMS<span>Pro</span></div>
          <h1>Welcome back</h1>
          <p>Sign in to manage your workforce.</p>

          {error && <div className="error-message">{error}</div>}

          {acceptedInvitationTenantId && (
            <div
              style={{
                background: '#fff7ed',
                border: '1px solid #fed7aa',
                borderRadius: 8,
                padding: '10px 12px',
                marginBottom: 14,
                fontSize: 13,
              }}
            >
              <p style={{ margin: '0 0 8px' }}>
                Your invitation was accepted, but the new company is not available yet. Retry below;
                you will not need to accept the invitation again.
              </p>
              <button
                type="button"
                className="primary-btn full-btn"
                disabled={loading}
                onClick={() => {
                  const tenantIdToRetry = acceptedInvitationTenantId;
                  if (tenantIdToRetry) {
                    void handleInvitationAccepted(tenantIdToRetry);
                  }
                }}
              >
                {loading ? 'Retrying...' : 'Retry company access'}
              </button>
            </div>
          )}

          <label>Email address</label>
          <input
            type="email"
            required
            value={email}
            onChange={event => setEmail(event.target.value)}
            placeholder="you@company.com"
          />

          <label>Password</label>
          <input
            type="password"
            required
            value={password}
            onChange={event => setPassword(event.target.value)}
            placeholder="Enter your password"
          />

          <button className="primary-btn full-btn" disabled={loading}>
            {loading ? 'Signing in...' : 'Sign in'}
          </button>
          <button
            type="button"
            className="secondary-btn full-btn"
            style={{ marginTop: 8 }}
            onClick={() => {
              setError('');
              setShowForgotPassword(true);
            }}
          >
            Forgot password?
          </button>
          <button
            type="button"
            className="secondary-btn full-btn"
            style={{ marginTop: 8 }}
            onClick={() => {
              setError('');
              setShowAcceptInvitation(true);
            }}
          >
            Accept Invitation
          </button>
        </form>
      </div>
    );
  }

  if (screen === 'companies') {
    return (
      <div className="auth-page">
        <div className="auth-card">
          <div className="brand auth-brand">HRMS<span>Pro</span></div>
          <h1>Select your company</h1>
          <p>Choose the workspace you want to open.</p>

          {error && <div className="error-message">{error}</div>}

          <div className="company-list">
            {memberships.map(company => (
              <button
                key={company.membershipId}
                className="company-option"
                onClick={() => chooseCompany(company.tenantId)}
                disabled={loading}
              >
                <strong>{company.tenantName}</strong>
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="app-shell">
      <div className="mobile-topbar">
        <button
          type="button"
          className="mobile-menu-btn"
          aria-label="Toggle navigation menu"
          aria-expanded={mobileNavOpen}
          onClick={() => setMobileNavOpen(v => !v)}
        >
          ☰ Menu
        </button>
        <div className="brand" style={{ padding: 0, fontSize: '19px' }}>HRMS <span>Pro</span></div>
        <button type="button" className="secondary-btn btn-sm" onClick={handleLogout}>Logout</button>
      </div>
      <div
        className={`sidebar-backdrop ${mobileNavOpen ? 'open' : ''}`}
        onClick={() => setMobileNavOpen(false)}
        aria-hidden="true"
      />
      <div className="app-layout">
        {/* Sidebar */}
        <aside className={`sidebar ${mobileNavOpen ? 'sidebar-open' : ''}`} aria-label="Primary Navigation">
          <div className="brand">HRMS <span>Pro</span></div>
          <div className="nav-heading" style={{ margin: '8px 0 4px', paddingLeft: '12px' }}>MAIN</div>
          <button className={`nav-btn ${screen === 'dashboard' ? 'active' : ''}`} onClick={() => selectScreen('dashboard')}>📊 Dashboard &amp; Staff</button>
          <button className={`nav-btn ${screen === 'attendance' ? 'active' : ''}`} onClick={navigateToAttendance}>⏱️ Attendance</button>
          <button className={`nav-btn ${screen === 'shifts' ? 'active' : ''}`} onClick={() => selectScreen('shifts')}>📅 Shifts</button>
          <button className={`nav-btn ${screen === 'payroll' ? 'active' : ''}`} onClick={() => selectScreen('payroll')}>💰 Payroll</button>
          <button className={`nav-btn ${screen === 'salary-advances' ? 'active' : ''}`} onClick={() => selectScreen('salary-advances')}>💵 Salary Advances</button>
          {isHrOrAdmin && (
            <button className={`nav-btn ${screen === 'salary-advance-approvals' ? 'active' : ''}`} onClick={() => selectScreen('salary-advance-approvals')}>💼 Advance Approvals</button>
          )}
          <button className={`nav-btn ${screen === 'expenses' ? 'active' : ''}`} onClick={() => selectScreen('expenses')}>🧾 My Expenses</button>
          {isHrOrAdmin && (
            <button className={`nav-btn ${screen === 'expense-approvals' ? 'active' : ''}`} onClick={() => selectScreen('expense-approvals')}>💼 Expense Management</button>
          )}
          <button className={`nav-btn ${screen === 'reimbursements' ? 'active' : ''}`} onClick={() => selectScreen('reimbursements')}>💸 Reimbursements</button>
          {isHrOrAdmin && (
            <button className={`nav-btn ${screen === 'reimbursement-approvals' ? 'active' : ''}`} onClick={() => selectScreen('reimbursement-approvals')}>✅ Reimbursement Queue</button>
          )}

          <div className="nav-heading" style={{ margin: '16px 0 4px', paddingLeft: '12px' }}>ORGANIZATION</div>
          <button className={`nav-btn ${screen === 'company' ? 'active' : ''}`} onClick={() => selectScreen('company')}>🏢 Branches &amp; Depts</button>
          <button className={`nav-btn ${screen === 'members' ? 'active' : ''}`} onClick={() => selectScreen('members')}>👥 Team Members</button>
          <button className={`nav-btn ${screen === 'roles' ? 'active' : ''}`} onClick={() => selectScreen('roles')}>🛡️ Roles &amp; RBAC</button>
          <button className={`nav-btn ${screen === 'ess' ? 'active' : ''}`} onClick={() => selectScreen('ess')}>👤 Self-Service (ESS)</button>
          <button className={`nav-btn ${screen === 'advanced-attendance' ? 'active' : ''}`} onClick={() => selectScreen('advanced-attendance')}>⏰ Advanced Attendance</button>
          <button className={`nav-btn ${screen === 'reports' ? 'active' : ''}`} onClick={() => selectScreen('reports')}>📊 Reports &amp; Exports</button>
          <button className={`nav-btn ${screen === 'analytics' ? 'active' : ''}`} onClick={() => selectScreen('analytics')}>📈 HR Analytics</button>
          <button className={`nav-btn ${screen === 'security' ? 'active' : ''}`} onClick={() => selectScreen('security')}>🔒 Security Settings</button>
          <button className={`nav-btn ${screen === 'notifications' ? 'active' : ''}`} onClick={() => selectScreen('notifications')}>🔔 Notifications</button>
          <button className={`nav-btn ${screen === 'recruitment' ? 'active' : ''}`} onClick={() => selectScreen('recruitment')}>📋 Recruitment</button>
          <button className={`nav-btn ${screen === 'performance' ? 'active' : ''}`} onClick={() => selectScreen('performance')}>🏆 Performance</button>
          <button className={`nav-btn ${screen === 'subscription' ? 'active' : ''}`} onClick={() => selectScreen('subscription')}>💳 Subscription</button>
          <button className={`nav-btn ${screen === 'portal' ? 'active' : ''}`} onClick={() => selectScreen('portal')}>📱 Web &amp; Mobile Portal</button>
        </aside>
        {/* Main content */}
        <main className="main-content">
          {screen === 'dashboard' && (
            <section className="dashboard-section">
              <div className="topbar" style={{ marginBottom: '22px' }}>
                <div>
                  <span className="breadcrumb">Workspace / Overview</span>
                  <h2>Dashboard &amp; Workforce</h2>
                </div>
                <div className="topbar-actions">
                  {hasPermission('PERM_notification:read') && <NotificationBell />}
                  {memberships.length > 1 && (
                    <select
                      aria-label="Switch company"
                      className="company-select-dropdown"
                      value={tenantId || ''}
                      onChange={(e) => chooseCompany(e.target.value)}
                    >
                      {memberships.map((m) => (
                        <option key={m.tenantId} value={m.tenantId}>
                          {m.tenantName} ({m.roles?.join(', ') || 'Member'})
                        </option>
                      ))}
                    </select>
                  )}
                  <span className="tenant-badge">🏢 {tenantName}</span>
                  <button onClick={() => setCompanySettingsModalOpen(true)} className="secondary-btn">
                    ⚙️ Settings
                  </button>
                  <button type="button" onClick={() => setShowChangePassword(true)} className="secondary-btn">Change Password</button>
          <button onClick={handleLogout} className="secondary-btn">Logout</button>
          {showChangePassword && (
            <ChangePasswordModal
              onClose={() => setShowChangePassword(false)}
              onSuccessLogout={() => {
                setShowChangePassword(false);
                handleLogout();
              }}
            />
          )}
                </div>
              </div>
              <DashboardOverview
                tenantName={tenantName}
                isHrOrAdmin={isHrOrAdmin}
                roles={activeTenantRoles}
                stats={stats}
                onNavigate={selectScreen}
                onAddEmployee={() => setShowForm(true)}
              />
            </section>
          )}
          {/* Employee Directory */}
          {screen === 'dashboard' && isHrOrAdmin && (
            <section className="table-card employee-list-section">
              <div className="list-header">
                <div>
                  <h3>Employee Directory ({totalEmployees})</h3>
                  <p style={{ margin: '4px 0 0', fontSize: '13px', color: '#64748b' }}>
                    Search, filter, inspect full profiles, manage documents, and update employment status.
                  </p>
                </div>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="secondary-btn"
                    disabled={employees.length === 0}
                    onClick={() =>
                      downloadCsv(
                        'employees-directory.csv',
                        ['Code', 'Name', 'Designation', 'Work Email', 'Branch', 'Department', 'Status', 'Joining Date'],
                        employees.map(emp => [
                          emp.employeeCode,
                          emp.fullName || `${emp.firstName} ${emp.lastName}`,
                          emp.designation,
                          emp.workEmail || '',
                          emp.branchName || '',
                          emp.departmentName || '',
                          emp.employmentStatus,
                          emp.joiningDate,
                        ])
                      )
                    }
                  >
                    ⬇ Export CSV
                  </button>
                  <button className="primary-btn" onClick={() => setShowForm(true)}>+ Add Employee</button>
                </div>
              </div>

              {error && <div className="error-message">{error}</div>}
              {actionSuccess && <div className="success-message">{actionSuccess}</div>}

              {/* Filters */}
              <div className="filters">
                <form className="search-group" onSubmit={handleSearchSubmit}>
                  <input
                    type="search"
                    placeholder="Search by name, code, email..."
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                  />
                  <button type="submit" className="secondary-btn" disabled={loading}>
                    Search
                  </button>
                </form>
                <select
                  aria-label="Filter by branch"
                  value={branchFilter}
                  onChange={e => handleBranchFilterChange(e.target.value)}
                  disabled={loadingOptions}
                >
                  <option value="">All Branches</option>
                  {branches.map(b => (
                    <option key={b.id} value={b.id}>{b.name}</option>
                  ))}
                </select>
                <select
                  aria-label="Filter by department"
                  value={departmentFilter}
                  onChange={e => handleDepartmentFilterChange(e.target.value)}
                  disabled={loadingOptions}
                >
                  <option value="">All Departments</option>
                  {departments.map(d => (
                    <option key={d.id} value={d.id}>{d.name}</option>
                  ))}
                </select>
                <select
                  aria-label="Filter by employment status"
                  value={statusFilter}
                  onChange={e => handleStatusFilterChange(e.target.value)}
                >
                  <option value="">All Statuses</option>
                  <option value="ACTIVE">Active</option>
                  <option value="PROBATION">Probation</option>
                  <option value="INACTIVE">Inactive</option>
                  <option value="TERMINATED">Terminated</option>
                </select>
              </div>

              {loading && employees.length === 0 ? (
                <div className="loading-state">Loading employees...</div>
              ) : employees.length === 0 ? (
                <div className="empty-state">
                  <h3>No Employees Found</h3>
                  <p>Try clearing search filters or add your first employee.</p>
                </div>
              ) : (
                <div className="table-scroll">
                  <table className="employee-table">
                    <thead>
                      <tr>
                        <th>EMPLOYEE</th>
                        <th>DESIGNATION</th>
                        <th>BRANCH</th>
                        <th>DEPARTMENT</th>
                        <th>STATUS</th>
                        <th>ACTIONS</th>
                      </tr>
                    </thead>
                    <tbody>
                      {employees.map(emp => (
                        <tr key={emp.id}>
                          <td>
                            <div className="employee-cell">
                              <div className="employee-avatar">
                                {`${emp.firstName?.[0] || ''}${emp.lastName?.[0] || ''}`.toUpperCase() || 'EM'}
                              </div>
                              <div>
                                <strong>{emp.fullName || `${emp.firstName} ${emp.lastName}`}</strong>
                                <small>{emp.employeeCode} • {emp.workEmail || emp.personalEmail || 'No email'}</small>
                              </div>
                            </div>
                          </td>
                          <td>{emp.designation}</td>
                          <td>{emp.branchName || '—'}</td>
                          <td>{emp.departmentName || '—'}</td>
                          <td>
                            <span className={`status ${emp.employmentStatus === 'ACTIVE' ? 'active' : ''}`}>
                              {emp.employmentStatus}
                            </span>
                          </td>
                          <td>
                            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                              <button className="secondary-btn btn-sm" onClick={() => openEmployeeProfile(emp.id)}>View</button>
                              <button className="secondary-btn btn-sm" onClick={() => startEditingEmployee(emp.id)}>Edit</button>
                              <button className="status-toggle-btn" onClick={() => handleToggleStatus(emp.id, emp.employmentStatus)}>
                                {emp.employmentStatus === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Pagination */}
              {totalPages > 0 && (
                <div className="pagination">
                  <span>
                    Page {currentPage + 1} of {totalPages} | {totalEmployees} employees
                  </span>
                  <div>
                    <button
                      className="secondary-btn"
                      disabled={currentPage <= 0 || loading}
                      onClick={() => handlePageChange(currentPage - 1)}
                    >
                      Previous
                    </button>
                    <button
                      className="secondary-btn"
                      disabled={currentPage >= totalPages - 1 || loading}
                      onClick={() => handlePageChange(currentPage + 1)}
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </section>
          )}
          {/* Attendance Screen */}
          {screen === 'attendance' && (
            <AttendanceView
              todayAttendance={todayAttendance}
              attendanceLoading={attendanceLoading}
              attendanceError={attendanceError}
              attendanceSuccess={attendanceSuccess}
              historyData={historyData}
              historyLoading={historyLoading}
              attHistoryPage={attHistoryPage}
              punchLoading={punchLoading}
              gpsLoading={gpsLoading}
              onCheckIn={handleCheckIn}
              onCheckOut={handleCheckOut}
              onLoadHistoryPage={loadAttendanceHistory}
              onRefresh={navigateToAttendance}
            />
          )}
          {/* Shift Management */}
          {screen === 'shifts' && (
            <ShiftManagement
              tenantName={tenantName}
              onBack={() => selectScreen('dashboard')}
              onLogout={handleLogout}
              embedded
            />
          )}
          {/* Payroll */}
          {screen === 'payroll' && (
            <PayrollManagement
              tenantName={tenantName}
              onBack={() => selectScreen('dashboard')}
              onLogout={handleLogout}
              onNavigateToAttendance={navigateToAttendance}
              onNavigateToShifts={() => selectScreen('shifts')}
              embedded
            />
          )}
          {/* Company Org (Branches & Departments) */}
          {screen === 'company' && (
            <div>
              <BranchDepartmentView />
            </div>
          )}
          {/* Team Members & Invitations */}
          {screen === 'members' && (
            <div>
              <MemberManagementView />
            </div>
          )}
          {/* Roles & Permissions (RBAC) */}
          {screen === 'roles' && (
            <div>
              <RoleManagementView onBack={() => selectScreen('dashboard')} />
            </div>
          )}
          {/* Salary Advances (Employee View) */}
          {screen === 'salary-advances' && (
            <div>
              <MySalaryAdvancesView
                onBack={() => selectScreen('dashboard')}
                onNavigateToAdmin={isHrOrAdmin ? () => selectScreen('salary-advance-approvals') : undefined}
              />
            </div>
          )}
          {/* Salary Advances (HR / Admin Approvals) */}
          {screen === 'salary-advance-approvals' && (
            <div>
              <AdminSalaryAdvancesView
                onBack={() => selectScreen('dashboard')}
                onNavigateToMyAdvances={() => selectScreen('salary-advances')}
              />
            </div>
          )}
          {/* Expenses & Reimbursements (Employee View) */}
          {screen === 'expenses' && (
            <div>
              <MyExpensesView
                onBack={() => selectScreen('dashboard')}
                onNavigateToAdmin={isHrOrAdmin ? () => selectScreen('expense-approvals') : undefined}
              />
            </div>
          )}
          {/* Expenses & Reimbursements (HR / Admin Approvals) */}
          {screen === 'expense-approvals' && (
            <div>
              <AdminExpensesView
                onBack={() => selectScreen('dashboard')}
                onNavigateToMyExpenses={() => selectScreen('expenses')}
              />
            </div>
          )}

          {/* Employee Reimbursements (Employee View) */}
          {screen === 'reimbursements' && (
            <div>
              <MyReimbursementsView
                onBack={() => selectScreen('dashboard')}
                onNavigateToAdmin={isHrOrAdmin ? () => selectScreen('reimbursement-approvals') : undefined}
              />
            </div>
          )}

          {/* Employee Reimbursements (Manager / HR / Admin Queue) */}
          {screen === 'reimbursement-approvals' && (
            <div>
              <AdminReimbursementsView
                onBack={() => selectScreen('dashboard')}
                onNavigateToMyReimbursements={() => selectScreen('reimbursements')}
              />
            </div>
          )}
          {/* Employee Self-Service */}
          {screen === 'ess' && (
            <div style={{ display: 'grid', gap: '20px' }}>
              <div className="view-header" style={{ flexWrap: 'wrap', gap: '12px', marginBottom: 0 }}>
                <div>
                  <h2>Employee Self-Service (ESS)</h2>
                  <p className="subtitle">Manage your profile, attendance breaks, leave applications, and payslips.</p>
                </div>
                <div className="header-actions" style={{ flexWrap: 'wrap' }}>
                  <button className="secondary-btn" onClick={() => selectScreen('expenses')}>🧾 My Expenses</button>
                  <button className="secondary-btn" onClick={() => selectScreen('salary-advances')}>💵 Salary Advances</button>
                  <button className="secondary-btn" onClick={() => selectScreen('dashboard')}>← Back</button>
                </div>
              </div>
              <div className="tab-navigation" role="tablist" style={{ flexWrap: 'wrap', marginBottom: 0 }}>
                <button type="button" role="tab" aria-selected={essTab === 'profile'} className={`tab-btn ${essTab === 'profile' ? 'active' : ''}`} onClick={() => setEssTab('profile')}>
                  👤 My Profile &amp; Docs
                </button>
                <button type="button" role="tab" aria-selected={essTab === 'attendance'} className={`tab-btn ${essTab === 'attendance' ? 'active' : ''}`} onClick={() => setEssTab('attendance')}>
                  ⏱️ Attendance &amp; Shift Swaps
                </button>
                <button type="button" role="tab" aria-selected={essTab === 'leave'} className={`tab-btn ${essTab === 'leave' ? 'active' : ''}`} onClick={() => setEssTab('leave')}>
                  🏖️ Leave &amp; Holidays
                </button>
                <button type="button" role="tab" aria-selected={essTab === 'payslips'} className={`tab-btn ${essTab === 'payslips' ? 'active' : ''}`} onClick={() => setEssTab('payslips')}>
                  📄 My Payslips
                </button>
              </div>
              {essTab === 'profile' && <MyProfile />}
              {essTab === 'attendance' && <MyAttendance />}
              {essTab === 'leave' && <MyLeave />}
              {essTab === 'payslips' && <MyPayslip />}
            </div>
          )}
          {/* Advanced Attendance */}
          {screen === 'advanced-attendance' && (
            <div>
              <button className="secondary-btn" onClick={() => selectScreen('dashboard')} style={{ marginBottom: '16px' }}>← Back</button>
              <AdvancedAttendance />
            </div>
          )}
          {/* Reports & Analytics */}
          {screen === 'reports' && (
            <div>
              <button className="secondary-btn" onClick={() => selectScreen('dashboard')} style={{ marginBottom: '16px' }}>← Back</button>
              <ReportsHome />
            </div>
          )}
          {/* HR Analytics Dashboard */}
          {screen === 'analytics' && (
            <div>
              <button className="secondary-btn" onClick={() => selectScreen('dashboard')} style={{ marginBottom: '16px' }}>← Back</button>
              <HrAnalyticsDashboard
                tenantName={tenantName}
                onNavigate={(target) => selectScreen(target)}
              />
            </div>
          )}
          {/* Security Settings */}
          {screen === 'security' && (
            <div>
              <button className="secondary-btn" onClick={() => selectScreen('dashboard')} style={{ marginBottom: '16px' }}>← Back</button>
              <SecuritySettingsView
                tenantId={tenantId}
                tenantName={tenantName}
                onLogout={handleLogout}
                onSwitchCompany={() => selectScreen('companies')}
              />
            </div>
          )}
          {/* Notifications */}
          {screen === 'notifications' && (
            <div>
              <button className="secondary-btn" onClick={() => selectScreen('dashboard')} style={{ marginBottom: '16px' }}>← Back</button>
              <NotificationInbox />
            </div>
          )}
          {/* Recruitment */}
          {screen === 'recruitment' && (
            <div>
              <button className="secondary-btn" onClick={() => selectScreen('dashboard')} style={{ marginBottom: '16px' }}>← Back</button>
              <Recruitment />
            </div>
          )}
          {/* Performance Management */}
          {screen === 'performance' && (
            <div>
              <button className="secondary-btn" onClick={() => selectScreen('dashboard')} style={{ marginBottom: '16px' }}>← Back</button>
              <Performance />
            </div>
          )}
          {/* Subscription & Billing */}
          {screen === 'subscription' && (
            <div>
              <button className="secondary-btn" onClick={() => selectScreen('dashboard')} style={{ marginBottom: '16px' }}>← Back</button>
              <Subscription />
            </div>
          )}
          {/* Web & Mobile Portal */}
          {screen === 'portal' && (
            <div>
              <button className="secondary-btn" onClick={() => selectScreen('dashboard')} style={{ marginBottom: '16px' }}>← Back</button>
              <Portal tenantName={tenantName} onNavigate={selectScreen} />
            </div>
          )}
          {/* Employee Detail & Edit Modal */}
          {selectedEmployee && (
            <EmployeeDetailView
              employee={selectedEmployee}
              isHrOrAdmin={isHrOrAdmin}
              branches={branches}
              departments={departments}
              documents={documents}
              history={history}
              loading={loading}
              docLoading={docLoading}
              error={error}
              actionSuccess={actionSuccess}
              editingEmployee={editingEmployee}
              editForm={editForm}
              uploadDocType={uploadDocType}
              onClose={() => setSelectedEmployee(null)}
              onStartEdit={startEditingEmployee}
              onCancelEdit={() => setEditingEmployee(false)}
              onUpdateEditField={updateEditField}
              onSaveEdit={handleUpdateEmployee}
              onToggleStatus={handleToggleStatus}
              onUploadDocTypeChange={setUploadDocType}
              onUploadFileChange={setUploadFile}
              onUploadDocument={handleUploadDocument}
              onDownloadDocument={handleDownloadDocument}
            />
          )}
          {/* Create Employee Modal */}
          {showForm && (
            <div className="modal-backdrop">
              <div className="employee-modal">
                <div className="modal-header">
                  <div>
                    <h2>Add Employee</h2>
                  </div>
                  <button className="close-btn" onClick={() => setShowForm(false)}>×</button>
                </div>
                <form onSubmit={handleCreateEmployee}>
                  <div className="form-grid">
                    <label>First Name *
                      <input required value={form.firstName} onChange={e => updateField('firstName', e.target.value)} />
                    </label>
                    <label>Last Name *
                      <input required value={form.lastName} onChange={e => updateField('lastName', e.target.value)} />
                    </label>
                    <label>Middle Name
                      <input value={form.middleName || ''} onChange={e => updateField('middleName', e.target.value)} />
                    </label>
                    <label>Designation *
                      <input required value={form.designation} onChange={e => updateField('designation', e.target.value)} />
                    </label>
                    <label>Work Email
                      <input type="email" value={form.workEmail || ''} onChange={e => updateField('workEmail', e.target.value)} />
                    </label>
                    <label>Phone
                      <input value={form.phone || ''} onChange={e => updateField('phone', e.target.value)} />
                    </label>
                    <label>Joining Date *
                      <input type="date" required value={form.joiningDate} onChange={e => updateField('joiningDate', e.target.value)} />
                    </label>
                    <label>Employment Type
                      <select value={form.employmentType} onChange={e => updateField('employmentType', e.target.value)}>
                        <option value="FULL_TIME">Full Time</option>
                        <option value="PART_TIME">Part Time</option>
                        <option value="CONTRACT">Contract</option>
                        <option value="INTERN">Intern</option>
                      </select>
                    </label>
                    <label>
                      Branch
                      <select
                        value={form.branchId || ''}
                        disabled={loadingOptions}
                        onChange={e =>
                          setForm(previous => ({
                            ...previous,
                            branchId: e.target.value || undefined,
                            departmentId: undefined,
                          }))
                        }
                      >
                        <option value="">
                          {loadingOptions ? 'Loading branches...' : 'Select Branch'}
                        </option>
                        {branches.map(branch => (
                          <option key={branch.id} value={branch.id}>
                            {branch.name} {branch.code ? `(${branch.code})` : ''}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Department
                      <select
                        value={form.departmentId || ''}
                        disabled={loadingOptions}
                        onChange={e =>
                          setForm(previous => ({
                            ...previous,
                            departmentId: e.target.value || undefined,
                          }))
                        }
                      >
                        <option value="">
                          {loadingOptions ? 'Loading departments...' : 'Select Department'}
                        </option>
                        {filteredDepartments.map(department => (
                          <option key={department.id} value={department.id}>
                            {department.name} {department.code ? `(${department.code})` : ''}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="checkbox-label">
                      <input type="checkbox" checked={form.createAccountInvitation} onChange={e => updateField('createAccountInvitation', e.target.checked)} />
                      Send account invitation
                    </label>
                  </div>
                  <div className="modal-actions">
                    <button type="button" className="secondary-btn" onClick={() => setShowForm(false)}>Cancel</button>
                    <button type="submit" className="primary-btn" disabled={loading}>{loading ? 'Saving...' : 'Save Employee'}</button>
                  </div>
                </form>
              </div>
            </div>
          )}
          {/* Company Settings Modal */}
          {companySettingsModalOpen && (
            <CompanySettingsModal
              isOpen={companySettingsModalOpen}
              onClose={() => setCompanySettingsModalOpen(false)}
              onUpdated={(updatedTenant) => {
                setTenantName(updatedTenant.name);
                localStorage.setItem('activeTenantName', updatedTenant.name);
              }}
            />
          )}
        </main>
      </div>
    </div>
    );
}

export default App;
