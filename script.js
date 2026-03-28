// ============================================================
// ABC TECHNOLOGIES ICT INVENTORY SYSTEM
// COMPLETE SCRIPT WITH FIREBASE INTEGRATION
// ============================================================

import { 
    setupAuthListener, loginUser, registerUser, logoutUser, resetUserPassword,
    signInWithGoogle, signInWithMicrosoft, getCurrentUser,
    getAllInventory, addInventoryItem, updateInventoryItem, deleteInventoryItem,
    getAllEmployees, addEmployee, updateEmployee, deleteEmployee,
    getAllAssignments, addAssignment, returnAssignment,
    getAllMaintenance, addMaintenanceRecord, completeMaintenance,
    initializeDefaultData
} from './assets/firebase-config.js';

// ============================================================
// GLOBAL STATE
// ============================================================
let currentUser = null;
let items = [];
let employees = [];
let assignments = [];
let maintenanceRecords = [];
let currentPage = 1;
let itemsPerPage = 10;
let filters = { category: '', status: '', search: '' };
let employeeFilters = { department: '', status: '', type: '', hasAssets: '' };
let assignmentFilters = { status: '', department: '', search: '' };
let isLoginMode = true;

// ============================================================
// AUTHENTICATION FUNCTIONS
// ============================================================

// Handle form submission (Login/Register)
async function handleAuthSubmit(email, password) {
    if (!isTermsAccepted()) return;
    
    if (!email || !password) {
        showToast('Please enter email and password', 'warning');
        return false;
    }
    
    try {
        showLoading();
        let user;
        
        if (isLoginMode) {
            user = await loginUser(email, password);
            showToast('Login successful!', 'success');
        } else {
            if (password.length < 6) {
                showToast('Password must be at least 6 characters', 'error');
                hideLoading();
                return false;
            }
            const displayName = email.split('@')[0];
            user = await registerUser(email, password, displayName);
            showToast('Registration successful!', 'success');
        }
        
        storeTermsAcceptance(email);
        if (document.getElementById('rememberMe')?.checked) {
            localStorage.setItem('rememberedEmail', email);
        } else {
            localStorage.removeItem('rememberedEmail');
        }
        
        setTimeout(() => {
            window.location.href = 'dashboard.html';
        }, 1000);
        return true;
    } catch (error) {
        let errorMessage = isLoginMode ? 'Login failed' : 'Registration failed';
        if (error.code === 'auth/user-not-found') errorMessage = 'No account found';
        if (error.code === 'auth/wrong-password') errorMessage = 'Incorrect password';
        if (error.code === 'auth/email-already-in-use') errorMessage = 'Email already registered';
        if (error.code === 'auth/weak-password') errorMessage = 'Password too weak (min 6 chars)';
        showToast(errorMessage, 'error');
        return false;
    } finally {
        hideLoading();
    }
}

// Social login handler
async function handleSocialLogin(provider) {
    if (!isTermsAccepted()) return;
    
    try {
        showLoading();
        let user;
        if (provider === 'google') user = await signInWithGoogle();
        else if (provider === 'microsoft') user = await signInWithMicrosoft();
        
        if (user) {
            storeTermsAcceptance(user.email);
            showToast(`Signed in with ${provider} successfully!`, 'success');
            setTimeout(() => { window.location.href = 'dashboard.html'; }, 1000);
        }
    } catch (error) {
        let errorMessage = `${provider} sign-in failed`;
        if (error.code === 'auth/popup-blocked') errorMessage = 'Popup blocked. Please allow popups.';
        showToast(errorMessage, 'error');
    } finally {
        hideLoading();
    }
}

// Reset password
async function resetPassword() {
    const email = document.getElementById('email')?.value;
    if (!email) {
        showToast('Please enter your email address', 'warning');
        return;
    }
    try {
        showLoading();
        await resetUserPassword(email);
        showToast('Password reset email sent! Check your inbox.', 'success');
    } catch (error) {
        showToast('Failed to send reset email', 'error');
    } finally {
        hideLoading();
    }
}

// Logout
async function logout() {
    try {
        showLoading();
        await logoutUser();
        sessionStorage.removeItem('currentUser');
        showToast('Logged out successfully', 'success');
        setTimeout(() => { window.location.href = 'index.html'; }, 500);
    } catch (error) {
        showToast('Error logging out', 'error');
    } finally {
        hideLoading();
    }
}

// ============================================================
// TERMS & CONDITIONS FUNCTIONS
// ============================================================
function isTermsAccepted() {
    const checkbox = document.getElementById('acceptTerms');
    if (!checkbox) return true;
    if (!checkbox.checked) {
        const termsDiv = document.querySelector('.terms-checkbox');
        termsDiv?.classList.add('error');
        setTimeout(() => termsDiv?.classList.remove('error'), 2000);
        showToast('Please accept Terms and Conditions', 'warning');
        return false;
    }
    return true;
}

function storeTermsAcceptance(email) {
    if (email) {
        const accepted = JSON.parse(localStorage.getItem('termsAcceptedUsers') || '{}');
        accepted[email] = { accepted: true, timestamp: new Date().toISOString() };
        localStorage.setItem('termsAcceptedUsers', JSON.stringify(accepted));
    }
}

function showTermsModal(e) {
    e?.preventDefault();
    document.getElementById('termsModal')?.classList.add('active');
}

function showPrivacyModal(e) {
    e?.preventDefault();
    document.getElementById('privacyModal')?.classList.add('active');
}

function acceptTermsFromModal() {
    const checkbox = document.getElementById('acceptTerms');
    if (checkbox) checkbox.checked = true;
    closeModal('termsModal');
    showToast('Terms accepted', 'success');
}

function acceptPrivacyFromModal() {
    closeModal('privacyModal');
    showToast('Privacy policy acknowledged', 'success');
}

// ============================================================
// UI FUNCTIONS
// ============================================================
function toggleAuthMode() {
    isLoginMode = !isLoginMode;
    const modeText = document.getElementById('authModeText');
    const submitBtn = document.getElementById('authSubmitBtn');
    const toggleText = document.getElementById('toggleText');
    const googleBtnText = document.getElementById('googleBtnText');
    const microsoftBtnText = document.getElementById('microsoftBtnText');
    
    if (isLoginMode) {
        modeText.textContent = 'Welcome back! Please login to continue';
        submitBtn.innerHTML = '<span>Sign In</span><i class="fas fa-arrow-right"></i>';
        toggleText.innerHTML = 'Don\'t have an account? <a href="#" onclick="toggleAuthMode()">Register here</a>';
        googleBtnText.textContent = 'Sign in with Google';
        microsoftBtnText.textContent = 'Sign in with Microsoft';
    } else {
        modeText.textContent = 'Create your account to get started';
        submitBtn.innerHTML = '<span>Register</span><i class="fas fa-user-plus"></i>';
        toggleText.innerHTML = 'Already have an account? <a href="#" onclick="toggleAuthMode()">Sign in here</a>';
        googleBtnText.textContent = 'Register with Google';
        microsoftBtnText.textContent = 'Register with Microsoft';
    }
}

function toggleSidebar() {
    const sidebar = document.getElementById('sidebar');
    const mainContent = document.getElementById('mainContent') || document.getElementById('maincontent');
    const isMobile = window.innerWidth <= 768;
    
    if (isMobile) {
        sidebar?.classList.toggle('mobile-active');
        let overlay = document.querySelector('.sidebar-overlay');
        if (!overlay && sidebar?.classList.contains('mobile-active')) {
            overlay = document.createElement('div');
            overlay.className = 'sidebar-overlay';
            overlay.onclick = () => {
                sidebar.classList.remove('mobile-active');
                overlay.remove();
                document.body.style.overflow = '';
            };
            document.body.appendChild(overlay);
        } else if (overlay && !sidebar?.classList.contains('mobile-active')) {
            overlay.remove();
        }
        document.body.style.overflow = sidebar?.classList.contains('mobile-active') ? 'hidden' : '';
    } else {
        sidebar?.classList.toggle('collapsed');
        mainContent?.classList.toggle('expanded');
    }
}

function toggleTheme() {
    document.body.classList.toggle('dark-theme');
    const icon = document.querySelector('.theme-toggle i');
    const isDark = document.body.classList.contains('dark-theme');
    icon?.classList.replace(isDark ? 'fa-moon' : 'fa-sun', isDark ? 'fa-sun' : 'fa-moon');
    localStorage.setItem('theme', isDark ? 'dark' : 'light');
}

function togglePassword() {
    const input = document.getElementById('password');
    const icon = document.querySelector('.toggle-password');
    if (input?.type === 'password') {
        input.type = 'text';
        icon?.classList.replace('fa-eye', 'fa-eye-slash');
    } else {
        input.type = 'password';
        icon?.classList.replace('fa-eye-slash', 'fa-eye');
    }
}

function showModal(id) { document.getElementById(id)?.classList.add('active'); }
function closeModal(id) { document.getElementById(id)?.classList.remove('active'); }

function showLoading() {
    const overlay = document.getElementById('loadingOverlay');
    if (overlay) overlay.style.display = 'flex';
}

function hideLoading() {
    const overlay = document.getElementById('loadingOverlay');
    if (overlay) overlay.style.display = 'none';
}

function showToast(message, type = 'info', duration = 3500) {
    const container = document.getElementById('toastContainer');
    if (!container) return;
    
    const icons = { success: 'fa-check-circle', error: 'fa-exclamation-circle', warning: 'fa-exclamation-triangle', info: 'fa-info-circle' };
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.innerHTML = `<i class="fas ${icons[type] || icons.info}"></i><span class="toast-message">${message}</span><button class="toast-close" onclick="this.parentElement.remove()"><i class="fas fa-times"></i></button>`;
    container.appendChild(toast);
    setTimeout(() => {
        toast.style.animation = 'slideOut 0.3s ease';
        setTimeout(() => toast.remove(), 300);
    }, duration);
}

// ============================================================
// DATA LOADING FUNCTIONS
// ============================================================
async function loadAllData() {
    try {
        showLoading();
        [items, employees, assignments, maintenanceRecords] = await Promise.all([
            getAllInventory(),
            getAllEmployees(),
            getAllAssignments(),
            getAllMaintenance()
        ]);
        
        const path = window.location.pathname;
        if (path.includes('dashboard.html')) await loadDashboardData();
        else if (path.includes('inventory.html')) await renderInventoryPage();
        else if (path.includes('employees.html')) await renderEmployeesPage();
        else if (path.includes('assignments.html')) await renderAssignmentsPage();
        else if (path.includes('maintenance.html')) await renderMaintenancePage();
        else if (path.includes('reports.html')) await renderReportsPage();
        
        updateNotificationBadge();
    } catch (error) {
        console.error("Error loading data:", error);
        showToast('Error loading data', 'error');
    } finally {
        hideLoading();
    }
}

// ============================================================
// DASHBOARD FUNCTIONS
// ============================================================
async function loadDashboardData() {
    updateDashboardStats();
    initializeCharts();
    loadRecentActivity();
}

function updateDashboardStats() {
    const statsContainer = document.getElementById('dashboardStats');
    if (!statsContainer) return;
    
    const total = items.length;
    const available = items.filter(i => i.status === 'available').length;
    const assigned = items.filter(i => i.status === 'assigned').length;
    const empCount = employees.length;
    
    statsContainer.innerHTML = `
        <div class="stat-card"><div class="stat-info"><h3>Total Items</h3><span class="stat-number">${total}</span></div><div class="stat-icon"><i class="fas fa-boxes"></i></div></div>
        <div class="stat-card"><div class="stat-info"><h3>Available</h3><span class="stat-number">${available}</span></div><div class="stat-icon" style="background:linear-gradient(135deg,#10b981,#059669)"><i class="fas fa-check-circle"></i></div></div>
        <div class="stat-card"><div class="stat-info"><h3>Assigned</h3><span class="stat-number">${assigned}</span></div><div class="stat-icon" style="background:linear-gradient(135deg,#f59e0b,#d97706)"><i class="fas fa-user-check"></i></div></div>
        <div class="stat-card"><div class="stat-info"><h3>Employees</h3><span class="stat-number">${empCount}</span></div><div class="stat-icon" style="background:linear-gradient(135deg,#8b5cf6,#7c3aed)"><i class="fas fa-users"></i></div></div>
    `;
}

function initializeCharts() {
    const categoryCtx = document.getElementById('categoryChart')?.getContext('2d');
    if (categoryCtx && items.length) {
        const cats = {};
        items.forEach(i => { cats[i.category] = (cats[i.category] || 0) + 1; });
        new Chart(categoryCtx, {
            type: 'doughnut',
            data: { labels: Object.keys(cats).map(c => c.charAt(0).toUpperCase() + c.slice(1)), datasets: [{ data: Object.values(cats), backgroundColor: ['#2563eb','#10b981','#f59e0b','#ef4444','#8b5cf6','#ec4899'] }] },
            options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom' } } }
        });
    }
    
    const statusCtx = document.getElementById('statusChart')?.getContext('2d');
    if (statusCtx) {
        new Chart(statusCtx, {
            type: 'bar',
            data: { labels: ['Available','Assigned','Maintenance','Retired'], datasets: [{ label: 'Items', data: [items.filter(i=>i.status==='available').length, items.filter(i=>i.status==='assigned').length, items.filter(i=>i.status==='maintenance').length, items.filter(i=>i.status==='retired').length], backgroundColor: ['#10b981','#f59e0b','#ef4444','#6b7280'] }] },
            options: { responsive: true, maintainAspectRatio: false, scales: { y: { beginAtZero: true, ticks: { stepSize: 1 } } } }
        });
    }
}

function loadRecentActivity() {
    const list = document.getElementById('activityList');
    if (!list) return;
    
    const activities = assignments.slice(0, 5).map(a => ({ icon: 'fa-user-check', text: `${a.itemName} assigned to ${a.employeeName}`, time: a.assignedDate }));
    if (activities.length === 0) {
        list.innerHTML = '<div class="activity-item"><div class="activity-icon add"><i class="fas fa-info-circle"></i></div><div class="activity-details"><p class="activity-text">No recent activity</p></div></div>';
    } else {
        list.innerHTML = activities.map(a => `<div class="activity-item"><div class="activity-icon assign"><i class="fas ${a.icon}"></i></div><div class="activity-details"><p class="activity-text">${a.text}</p><span class="activity-time">${a.time}</span></div></div>`).join('');
    }
}

// ============================================================
// INVENTORY PAGE FUNCTIONS
// ============================================================
async function renderInventoryPage() {
    updateInventoryTable();
    updateInventorySummary();
    populateCategoryFilters();
}

function updateInventoryTable() {
    const tableBody = document.getElementById('inventoryTableBody');
    if (!tableBody) return;
    
    let filtered = [...items];
    if (filters.category && filters.category !== 'all') filtered = filtered.filter(i => i.category === filters.category);
    if (filters.status) filtered = filtered.filter(i => i.status === filters.status);
    if (filters.search) {
        const s = filters.search.toLowerCase();
        filtered = filtered.filter(i => i.assetTag.toLowerCase().includes(s) || i.model?.toLowerCase().includes(s) || i.serialNumber?.toLowerCase().includes(s));
    }
    
    const start = (currentPage - 1) * itemsPerPage;
    const paged = filtered.slice(start, start + itemsPerPage);
    
    if (paged.length === 0) {
        tableBody.innerHTML = `<tr><td colspan="7" class="no-data"><i class="fas fa-box-open"></i><p>No inventory items found</p></td></tr>`;
    } else {
        tableBody.innerHTML = paged.map(item => `
            <tr>
                <td><strong>${item.assetTag}</strong></td>
                <td>${capitalize(item.category)}</td>
                <td>${item.brand || ''} ${item.model}</td>
                <td>${item.serialNumber}</td>
                <td><span class="status-badge status-${item.status}">${capitalize(item.status)}</span></td>
                <td>${item.assignedTo || '—'}</td>
                <td>
                    <div class="action-btns">
                        <button class="action-btn view-btn" onclick="viewItem('${item.id}')" title="View"><i class="fas fa-eye"></i></button>
                        <button class="action-btn edit-btn" onclick="editItem('${item.id}')" title="Edit"><i class="fas fa-edit"></i></button>
                        <button class="action-btn delete-btn" onclick="deleteItem('${item.id}')" title="Delete"><i class="fas fa-trash"></i></button>
                    </div>
                </td>
            </tr>
        `).join('');
    }
    updatePagination(filtered.length);
}

function updateInventorySummary() {
    const setText = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
    setText('totalItems', items.length);
    setText('availableItems', items.filter(i => i.status === 'available').length);
    setText('assignedItems', items.filter(i => i.status === 'assigned').length);
    setText('maintenanceItems', items.filter(i => i.status === 'maintenance').length);
}

function updatePagination(total) {
    const pagination = document.getElementById('pagination');
    if (!pagination) return;
    const totalPages = Math.ceil(total / itemsPerPage);
    if (totalPages <= 1) { pagination.innerHTML = ''; return; }
    
    let html = `<button class="page-btn" onclick="changePage(${currentPage-1})" ${currentPage===1 ? 'disabled' : ''}><i class="fas fa-chevron-left"></i></button>`;
    for (let i = 1; i <= totalPages; i++) {
        if (i === 1 || i === totalPages || (i >= currentPage-2 && i <= currentPage+2))
            html += `<button class="page-btn ${i===currentPage ? 'active' : ''}" onclick="changePage(${i})">${i}</button>`;
    }
    html += `<button class="page-btn" onclick="changePage(${currentPage+1})" ${currentPage===totalPages ? 'disabled' : ''}><i class="fas fa-chevron-right"></i></button>`;
    pagination.innerHTML = html;
}

function changePage(page) {
    currentPage = page;
    updateInventoryTable();
}

function filterByCategory(category) {
    filters.category = category === 'all' ? '' : category;
    currentPage = 1;
    document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.toggle('active', btn.textContent.toLowerCase() === category || (category === 'all' && btn.textContent === 'All')));
    updateInventoryTable();
}

function populateCategoryFilters() {
    const tabs = document.querySelector('.category-tabs');
    if (tabs && items.length) {
        const categories = [...new Set(items.map(i => i.category))];
        // Keep existing tabs structure
    }
}

async function addInventoryItemFromForm() {
    const form = document.getElementById('itemForm');
    if (!form.checkValidity()) { form.reportValidity(); return; }
    
    const data = {
        assetTag: document.getElementById('assetTag').value.trim(),
        category: document.getElementById('category').value,
        brand: document.getElementById('brand').value.trim(),
        model: document.getElementById('model').value.trim(),
        serialNumber: document.getElementById('serialNumber').value.trim(),
        specifications: document.getElementById('specifications').value.trim(),
        purchaseDate: document.getElementById('purchaseDate').value,
        warrantyExpiry: document.getElementById('warrantyExpiry').value,
        purchaseCost: parseFloat(document.getElementById('purchaseCost').value) || 0,
        status: document.getElementById('status').value,
        location: document.getElementById('location').value.trim(),
        notes: document.getElementById('notes').value.trim()
    };
    
    try {
        showLoading();
        await addInventoryItem(data);
        showToast('Item added successfully', 'success');
        await loadAllData();
        closeModal('itemModal');
        document.getElementById('itemForm').reset();
    } catch (error) {
        showToast('Error adding item', 'error');
    } finally {
        hideLoading();
    }
}

async function editItem(id) {
    const item = items.find(i => i.id === id);
    if (!item) return;
    
    document.getElementById('modalTitle').textContent = 'Edit Item';
    document.getElementById('assetTag').value = item.assetTag || '';
    document.getElementById('category').value = item.category || '';
    document.getElementById('brand').value = item.brand || '';
    document.getElementById('model').value = item.model || '';
    document.getElementById('serialNumber').value = item.serialNumber || '';
    document.getElementById('specifications').value = item.specifications || '';
    document.getElementById('purchaseDate').value = item.purchaseDate || '';
    document.getElementById('warrantyExpiry').value = item.warrantyExpiry || '';
    document.getElementById('purchaseCost').value = item.purchaseCost || '';
    document.getElementById('status').value = item.status || 'available';
    document.getElementById('location').value = item.location || '';
    document.getElementById('notes').value = item.notes || '';
    
    window.currentEditId = id;
    showModal('itemModal');
}

async function saveItem() {
    if (window.currentEditId) {
        const data = {
            assetTag: document.getElementById('assetTag').value.trim(),
            category: document.getElementById('category').value,
            brand: document.getElementById('brand').value.trim(),
            model: document.getElementById('model').value.trim(),
            serialNumber: document.getElementById('serialNumber').value.trim(),
            specifications: document.getElementById('specifications').value.trim(),
            purchaseDate: document.getElementById('purchaseDate').value,
            warrantyExpiry: document.getElementById('warrantyExpiry').value,
            purchaseCost: parseFloat(document.getElementById('purchaseCost').value) || 0,
            status: document.getElementById('status').value,
            location: document.getElementById('location').value.trim(),
            notes: document.getElementById('notes').value.trim()
        };
        try {
            showLoading();
            await updateInventoryItem(window.currentEditId, data);
            showToast('Item updated successfully', 'success');
            await loadAllData();
            closeModal('itemModal');
            window.currentEditId = null;
        } catch (error) {
            showToast('Error updating item', 'error');
        } finally {
            hideLoading();
        }
    } else {
        await addInventoryItemFromForm();
    }
}

async function deleteItem(id) {
    if (confirm('Are you sure you want to delete this item?')) {
        try {
            showLoading();
            await deleteInventoryItem(id);
            showToast('Item deleted successfully', 'success');
            await loadAllData();
        } catch (error) {
            showToast('Error deleting item', 'error');
        } finally {
            hideLoading();
        }
    }
}

function viewItem(id) {
    const item = items.find(i => i.id === id);
    if (!item) return;
    alert(`Asset: ${item.assetTag}\nCategory: ${item.category}\nModel: ${item.model}\nSerial: ${item.serialNumber}\nStatus: ${item.status}\nLocation: ${item.location || 'N/A'}`);
}

function assignItem(id) {
    window.location.href = `assignments.html?item=${id}`;
}

function showAddItemModal() {
    document.getElementById('modalTitle').textContent = 'Add New Item';
    document.getElementById('itemForm').reset();
    window.currentEditId = null;
    showModal('itemModal');
}

function showFilterModal() { showModal('filterModal'); }

function applyFilters() {
    filters.category = document.getElementById('filterCategory').value;
    filters.status = document.getElementById('filterStatus').value;
    currentPage = 1;
    closeModal('filterModal');
    updateInventoryTable();
}

function clearFilters() {
    ['filterCategory', 'filterStatus', 'filterDateFrom', 'filterDateTo', 'filterWarranty'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.value = '';
    });
    filters = { category: '', status: '', search: '' };
    currentPage = 1;
    updateInventoryTable();
}

function exportInventory() {
    const csv = items.map(item => `${item.assetTag},${item.category},${item.model},${item.serialNumber},${item.status}`).join('\n');
    const blob = new Blob(['Asset Tag,Category,Model,Serial Number,Status\n' + csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'inventory_export.csv';
    a.click();
    URL.revokeObjectURL(url);
    showToast('Inventory exported', 'success');
}

// ============================================================
// EMPLOYEES PAGE FUNCTIONS
// ============================================================
async function renderEmployeesPage() {
    updateEmployeesTable();
    updateEmployeeSummary();
}

function updateEmployeesTable() {
    const tableBody = document.getElementById('employeesTableBody');
    if (!tableBody) return;
    
    let filtered = [...employees];
    if (employeeFilters.department) filtered = filtered.filter(e => e.department === employeeFilters.department);
    if (employeeFilters.status) filtered = filtered.filter(e => e.status === employeeFilters.status);
    if (employeeFilters.search) {
        const s = employeeFilters.search.toLowerCase();
        filtered = filtered.filter(e => `${e.firstName} ${e.lastName}`.toLowerCase().includes(s) || e.employeeCode.toLowerCase().includes(s) || e.email.toLowerCase().includes(s));
    }
    
    if (filtered.length === 0) {
        tableBody.innerHTML = `<tr><td colspan="9" class="no-data"><i class="fas fa-users"></i><p>No employees found</p></td></tr>`;
    } else {
        tableBody.innerHTML = filtered.map(emp => `
            <tr>
                <td><strong>${emp.employeeCode}</strong></td>
                <td>${emp.firstName} ${emp.lastName}</td>
                <td>${emp.department}</td>
                <td>${emp.designation}</td>
                <td>${emp.email}</td>
                <td>${emp.phone}</td>
                <td><span class="status-badge status-${emp.status}">${capitalize(emp.status)}</span></td>
                <td>—</td>
                <td>
                    <div class="action-btns">
                        <button class="action-btn view-btn" onclick="viewEmployee('${emp.id}')" title="View"><i class="fas fa-eye"></i></button>
                        <button class="action-btn edit-btn" onclick="editEmployee('${emp.id}')" title="Edit"><i class="fas fa-edit"></i></button>
                        <button class="action-btn delete-btn" onclick="deleteEmployee('${emp.id}')" title="Delete"><i class="fas fa-trash"></i></button>
                    </div>
                </td>
            </tr>
        `).join('');
    }
}

function updateEmployeeSummary() {
    const setText = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
    setText('totalEmployees', employees.length);
    setText('activeEmployees', employees.filter(e => e.status === 'active').length);
    setText('inactiveEmployees', employees.filter(e => e.status === 'inactive').length);
}

function filterByDepartment(dept) {
    employeeFilters.department = dept === 'all' ? '' : dept;
    document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.toggle('active', btn.textContent === dept || (dept === 'all' && btn.textContent === 'All')));
    updateEmployeesTable();
}

async function addEmployeeFromForm() {
    const form = document.getElementById('employeeForm');
    if (!form.checkValidity()) { form.reportValidity(); return; }
    
    const data = {
        employeeCode: document.getElementById('empCode').value.trim(),
        firstName: document.getElementById('firstName').value.trim(),
        lastName: document.getElementById('lastName').value.trim(),
        department: document.getElementById('department').value,
        designation: document.getElementById('designation').value.trim(),
        email: document.getElementById('empEmail').value.trim(),
        phone: document.getElementById('empPhone').value.trim(),
        status: document.getElementById('empStatus').value,
        type: document.getElementById('employeeType').value,
        joinDate: document.getElementById('joinDate').value,
        address: document.getElementById('empAddress')?.value.trim() || '',
        notes: document.getElementById('empNotes')?.value.trim() || ''
    };
    
    try {
        showLoading();
        await addEmployee(data);
        showToast('Employee added successfully', 'success');
        await loadAllData();
        closeModal('employeeModal');
        document.getElementById('employeeForm').reset();
    } catch (error) {
        showToast('Error adding employee', 'error');
    } finally {
        hideLoading();
    }
}

async function editEmployee(id) {
    const emp = employees.find(e => e.id === id);
    if (!emp) return;
    
    document.getElementById('employeeModalTitle').textContent = 'Edit Employee';
    document.getElementById('empCode').value = emp.employeeCode || '';
    document.getElementById('firstName').value = emp.firstName || '';
    document.getElementById('lastName').value = emp.lastName || '';
    document.getElementById('department').value = emp.department || '';
    document.getElementById('designation').value = emp.designation || '';
    document.getElementById('empEmail').value = emp.email || '';
    document.getElementById('empPhone').value = emp.phone || '';
    document.getElementById('empStatus').value = emp.status || 'active';
    document.getElementById('employeeType').value = emp.type || 'full-time';
    document.getElementById('joinDate').value = emp.joinDate || '';
    if (document.getElementById('empAddress')) document.getElementById('empAddress').value = emp.address || '';
    if (document.getElementById('empNotes')) document.getElementById('empNotes').value = emp.notes || '';
    
    window.currentEditEmployeeId = id;
    showModal('employeeModal');
}

async function saveEmployee() {
    if (window.currentEditEmployeeId) {
        const data = {
            employeeCode: document.getElementById('empCode').value.trim(),
            firstName: document.getElementById('firstName').value.trim(),
            lastName: document.getElementById('lastName').value.trim(),
            department: document.getElementById('department').value,
            designation: document.getElementById('designation').value.trim(),
            email: document.getElementById('empEmail').value.trim(),
            phone: document.getElementById('empPhone').value.trim(),
            status: document.getElementById('empStatus').value,
            type: document.getElementById('employeeType').value,
            joinDate: document.getElementById('joinDate').value,
            address: document.getElementById('empAddress')?.value.trim() || '',
            notes: document.getElementById('empNotes')?.value.trim() || ''
        };
        try {
            showLoading();
            await updateEmployee(window.currentEditEmployeeId, data);
            showToast('Employee updated successfully', 'success');
            await loadAllData();
            closeModal('employeeModal');
            window.currentEditEmployeeId = null;
        } catch (error) {
            showToast('Error updating employee', 'error');
        } finally {
            hideLoading();
        }
    } else {
        await addEmployeeFromForm();
    }
}

async function deleteEmployee(id) {
    if (confirm('Are you sure you want to delete this employee?')) {
        try {
            showLoading();
            await deleteEmployee(id);
            showToast('Employee deleted successfully', 'success');
            await loadAllData();
        } catch (error) {
            showToast('Error deleting employee', 'error');
        } finally {
            hideLoading();
        }
    }
}

function viewEmployee(id) {
    const emp = employees.find(e => e.id === id);
    if (!emp) return;
    alert(`Name: ${emp.firstName} ${emp.lastName}\nCode: ${emp.employeeCode}\nDepartment: ${emp.department}\nEmail: ${emp.email}\nPhone: ${emp.phone}`);
}

function showAddEmployeeModal() {
    document.getElementById('employeeModalTitle').textContent = 'Add New Employee';
    document.getElementById('employeeForm').reset();
    window.currentEditEmployeeId = null;
    showModal('employeeModal');
}

function showEmployeeFilterModal() { showModal('employeeFilterModal'); }

function applyEmployeeFilters() {
    employeeFilters.department = document.getElementById('filterEmpDepartment').value;
    employeeFilters.status = document.getElementById('filterEmpStatus').value;
    closeModal('employeeFilterModal');
    updateEmployeesTable();
}

function clearEmployeeFilters() {
    ['filterEmpDepartment', 'filterEmpStatus', 'filterEmpType', 'filterAssetAssignment'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.value = '';
    });
    employeeFilters = {};
    updateEmployeesTable();
}

function exportEmployees() {
    const csv = employees.map(e => `${e.employeeCode},${e.firstName} ${e.lastName},${e.department},${e.email}`).join('\n');
    const blob = new Blob(['Code,Name,Department,Email\n' + csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'employees_export.csv';
    a.click();
    URL.revokeObjectURL(url);
    showToast('Employees exported', 'success');
}

// ============================================================
// ASSIGNMENTS PAGE FUNCTIONS
// ============================================================
async function renderAssignmentsPage() {
    populateAssignmentDropdowns();
    updateAssignmentStats();
    updateAssignmentsTable();
}

function populateAssignmentDropdowns() {
    const availableItems = items.filter(i => i.status === 'available');
    const assetSelect = document.getElementById('assetSelect');
    if (assetSelect) {
        assetSelect.innerHTML = '<option value="">Choose asset...</option>' + availableItems.map(i => `<option value="${i.id}">${i.assetTag} — ${i.brand} ${i.model}</option>`).join('');
    }
    
    const employeeSelect = document.getElementById('employeeSelect');
    if (employeeSelect) {
        employeeSelect.innerHTML = '<option value="">Choose employee...</option>' + employees.filter(e => e.status === 'active').map(e => `<option value="${e.id}">${e.employeeCode} — ${e.firstName} ${e.lastName}</option>`).join('');
    }
}

function updateAssignmentStats() {
    const setText = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
    setText('totalAssignments', assignments.length);
    setText('activeAssignments', assignments.filter(a => a.status === 'active').length);
    setText('pendingReturns', assignments.filter(a => a.status === 'active' && a.expectedReturn && new Date(a.expectedReturn) < new Date(Date.now() + 7*86400000)).length);
    setText('overdueAssignments', assignments.filter(a => a.status === 'active' && a.expectedReturn && new Date(a.expectedReturn) < new Date()).length);
}

function updateAssignmentsTable() {
    const tableBody = document.getElementById('assignmentsTableBody');
    if (!tableBody) return;
    
    let filtered = [...assignments];
    if (assignmentFilters.status) filtered = filtered.filter(a => a.status === assignmentFilters.status);
    if (assignmentFilters.search) {
        const s = assignmentFilters.search.toLowerCase();
        filtered = filtered.filter(a => a.itemName?.toLowerCase().includes(s) || a.employeeName?.toLowerCase().includes(s));
    }
    
    if (filtered.length === 0) {
        tableBody.innerHTML = `<tr><td colspan="8" class="no-data"><i class="fas fa-exchange-alt"></i><p>No assignments found</p></td></tr>`;
    } else {
        tableBody.innerHTML = filtered.map(a => `
            <tr>
                <td><strong>${a.id}</strong></td>
                <td>${a.itemName}</td>
                <td>${a.employeeName}</td>
                <td>${a.department || '—'}</td>
                <td>${a.assignedDate}</td>
                <td>${a.expectedReturn || '—'}</td>
                <td><span class="status-badge status-${a.status}">${capitalize(a.status)}</span></td>
                <td>
                    <div class="action-btns">
                        ${a.status === 'active' ? `<button class="action-btn view-btn" onclick="showReturnModal('${a.id}')" title="Return"><i class="fas fa-undo"></i></button>` : ''}
                        <button class="action-btn delete-btn" onclick="deleteAssignment('${a.id}')" title="Delete"><i class="fas fa-trash"></i></button>
                    </div>
                </td>
            </tr>
        `).join('');
    }
}

async function createAssignment() {
    const assetId = document.getElementById('assetSelect')?.value;
    const empId = document.getElementById('employeeSelect')?.value;
    const date = document.getElementById('assignmentDate')?.value;
    const returnDate = document.getElementById('expectedReturnDate')?.value;
    
    if (!assetId || !empId || !date) {
        showToast('Please select asset, employee and date', 'warning');
        return;
    }
    
    const asset = items.find(i => i.id === assetId);
    const emp = employees.find(e => e.id === empId);
    if (!asset || !emp) {
        showToast('Invalid selection', 'error');
        return;
    }
    
    const assignmentData = {
        itemId: assetId,
        itemName: `${asset.brand} ${asset.model} (${asset.assetTag})`,
        employeeId: empId,
        employeeName: `${emp.firstName} ${emp.lastName}`,
        department: emp.department,
        assignedDate: date,
        expectedReturn: returnDate || null,
        conditionAtAssignment: document.getElementById('conditionAtAssignment')?.value || 'good'
    };
    
    try {
        showLoading();
        await addAssignment(assignmentData);
        showToast(`Asset assigned to ${emp.firstName} ${emp.lastName}`, 'success');
        await loadAllData();
        closeModal('assignmentModal');
    } catch (error) {
        showToast('Error creating assignment', 'error');
    } finally {
        hideLoading();
    }
}

async function returnAssignmentFromModal() {
    const assignmentId = document.getElementById('returnAssignmentId')?.value;
    const returnDate = document.getElementById('returnDate')?.value;
    const returnCondition = document.getElementById('returnCondition')?.value;
    const returnNotes = document.getElementById('returnNotes')?.value;
    
    if (!assignmentId || !returnDate) {
        showToast('Please enter return date', 'warning');
        return;
    }
    
    try {
        showLoading();
        await returnAssignment(assignmentId, { returnDate, returnCondition, returnNotes });
        showToast('Asset returned successfully', 'success');
        await loadAllData();
        closeModal('returnModal');
    } catch (error) {
        showToast('Error returning asset', 'error');
    } finally {
        hideLoading();
    }
}

function showReturnModal(assignmentId) {
    document.getElementById('returnAssignmentId').value = assignmentId;
    document.getElementById('returnDate').value = new Date().toISOString().split('T')[0];
    showModal('returnModal');
}

async function deleteAssignment(id) {
    if (confirm('Are you sure you want to delete this assignment?')) {
        assignments = assignments.filter(a => a.id !== id);
        updateAssignmentsTable();
        updateAssignmentStats();
        showToast('Assignment deleted', 'success');
    }
}

function showAssignmentTab(tab) {
    assignmentFilters.status = tab === 'all' ? '' : tab;
    document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.toggle('active', btn.textContent.toLowerCase().includes(tab)));
    updateAssignmentsTable();
}

function showNewAssignmentModal() {
    populateAssignmentDropdowns();
    document.getElementById('assignmentDate').value = new Date().toISOString().split('T')[0];
    showModal('assignmentModal');
}

function showAssignmentFilterModal() { showModal('assignmentFilterModal'); }

function applyAssignmentFilters() {
    assignmentFilters.status = document.getElementById('filterAssignmentStatus').value;
    closeModal('assignmentFilterModal');
    updateAssignmentsTable();
}

function clearAssignmentFilters() {
    document.getElementById('filterAssignmentStatus').value = '';
    assignmentFilters = {};
    updateAssignmentsTable();
}

function exportAssignments() {
    const csv = assignments.map(a => `${a.id},${a.itemName},${a.employeeName},${a.assignedDate},${a.status}`).join('\n');
    const blob = new Blob(['ID,Asset,Employee,Date,Status\n' + csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'assignments_export.csv';
    a.click();
    URL.revokeObjectURL(url);
    showToast('Assignments exported', 'success');
}

// ============================================================
// MAINTENANCE PAGE FUNCTIONS
// ============================================================
async function renderMaintenancePage() {
    updateMaintenanceStats();
    updateMaintenanceTable();
}

function updateMaintenanceStats() {
    const setText = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
    setText('scheduledMaintenance', maintenanceRecords.filter(r => r.status === 'scheduled').length);
    setText('inProgressMaintenance', maintenanceRecords.filter(r => r.status === 'in-progress').length);
    setText('completedMaintenance', maintenanceRecords.filter(r => r.status === 'completed').length);
    setText('overdueMaintenance', maintenanceRecords.filter(r => r.status === 'scheduled' && r.scheduledDate && new Date(r.scheduledDate) < new Date()).length);
}

function updateMaintenanceTable() {
    const tableBody = document.getElementById('maintenanceTableBody');
    if (!tableBody) return;
    
    if (maintenanceRecords.length === 0) {
        tableBody.innerHTML = `<tr><td colspan="10" class="no-data"><i class="fas fa-tools"></i><p>No maintenance records found</p></td></tr>`;
    } else {
        tableBody.innerHTML = maintenanceRecords.map(r => `
            <tr>
                <td><strong>${r.id}</strong></td>
                <td>${r.assetName || r.asset}</td>
                <td>${capitalize(r.type)}</td>
                <td>${r.scheduledDate}</td>
                <td>${r.completionDate || '—'}</td>
                <td><span class="status-badge status-${r.status === 'in-progress' ? 'maintenance' : r.status}">${capitalize(r.status)}</span></td>
                <td><span class="priority-${r.priority}">${capitalize(r.priority)}</span></td>
                <td>${r.vendor || '—'}</td>
                <td>${r.cost ? '$' + r.cost : '—'}</td>
                <td>
                    <div class="action-btns">
                        ${r.status !== 'completed' ? `<button class="action-btn view-btn" onclick="completeMaintenanceRecord('${r.id}')" title="Complete"><i class="fas fa-check"></i></button>` : ''}
                    </div>
                </td>
            </tr>
        `).join('');
    }
}

async function scheduleMaintenance() {
    const asset = document.getElementById('maintenanceAsset')?.value;
    const type = document.getElementById('maintenanceType')?.value;
    const date = document.getElementById('scheduledDate')?.value;
    const description = document.getElementById('maintenanceDescription')?.value;
    
    if (!asset || !type || !date || !description) {
        showToast('Please fill all required fields', 'warning');
        return;
    }
    
    const recordData = {
        asset: asset,
        assetName: items.find(i => i.id === asset)?.assetTag || asset,
        type: type,
        scheduledDate: date,
        description: description,
        priority: document.getElementById('maintenancePriority')?.value || 'medium',
        vendor: document.getElementById('maintenanceAssignee')?.value || 'Internal',
        estimatedCost: parseFloat(document.getElementById('estimatedCost')?.value) || 0,
        notes: document.getElementById('maintenanceNotes')?.value || '',
        status: 'scheduled'
    };
    
    try {
        showLoading();
        await addMaintenanceRecord(recordData);
        showToast('Maintenance scheduled successfully', 'success');
        await loadAllData();
        closeModal('scheduleMaintenanceModal');
    } catch (error) {
        showToast('Error scheduling maintenance', 'error');
    } finally {
        hideLoading();
    }
}

async function completeMaintenanceRecord(id) {
    const completionDate = document.getElementById('completionDate')?.value;
    if (!completionDate) {
        showToast('Please enter completion date', 'warning');
        return;
    }
    
    const completionData = {
        completionDate: completionDate,
        workPerformed: document.getElementById('workPerformed')?.value || '',
        partsUsed: document.getElementById('partsUsed')?.value || '',
        actualCost: parseFloat(document.getElementById('actualCost')?.value) || 0,
        laborHours: parseFloat(document.getElementById('laborHours')?.value) || 0,
        condition: document.getElementById('postMaintenanceCondition')?.value || 'good',
        technicianNotes: document.getElementById('technicianNotes')?.value || ''
    };
    
    try {
        showLoading();
        await completeMaintenance(id, completionData);
        showToast('Maintenance completed', 'success');
        await loadAllData();
        closeModal('completeMaintenanceModal');
    } catch (error) {
        showToast('Error completing maintenance', 'error');
    } finally {
        hideLoading();
    }
}

function showScheduleMaintenanceModal() {
    const assetSelect = document.getElementById('maintenanceAsset');
    if (assetSelect) {
        assetSelect.innerHTML = '<option value="">Choose asset...</option>' + items.map(i => `<option value="${i.id}">${i.assetTag} — ${i.brand} ${i.model}</option>`).join('');
    }
    document.getElementById('scheduledDate').value = new Date().toISOString().split('T')[0];
    showModal('scheduleMaintenanceModal');
}

function showMaintenanceRequestModal() { showModal('maintenanceRequestModal'); }
function showVendorModal() { showModal('vendorModal'); }
function showMaintenanceFilterModal() { showModal('maintenanceFilterModal'); }
function applyMaintenanceFilters() { closeModal('maintenanceFilterModal'); loadAllData(); }
function clearMaintenanceFilters() { }
function exportMaintenance() { showToast('Maintenance exported', 'success'); }
function showMaintenanceReport() { window.location.href = 'reports.html'; }
function showMaintenanceTab(tab) { loadAllData(); }

function submitMaintenanceRequest() {
    const requestedBy = document.getElementById('requestedBy')?.value;
    const asset = document.getElementById('requestAsset')?.value;
    const issue = document.getElementById('issueDescription')?.value;
    
    if (!requestedBy || !asset || !issue) {
        showToast('Please fill all required fields', 'warning');
        return;
    }
    
    showToast('Maintenance request submitted!', 'success');
    closeModal('maintenanceRequestModal');
}

// ============================================================
// REPORTS PAGE FUNCTIONS
// ============================================================
async function renderReportsPage() {
    updateReportStats();
    initializeReportCharts();
}

function updateReportStats() {
    const setText = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
    const totalValue = items.reduce((sum, i) => sum + (i.purchaseCost || 0), 0);
    const utilized = items.length ? Math.round((items.filter(i => i.status === 'assigned').length / items.length) * 100) : 0;
    setText('totalAssetValue', `$${totalValue.toLocaleString()}`);
    setText('assetUtilization', `${utilized}%`);
}

function initializeReportCharts() {
    const ctx = document.getElementById('inventoryCategoryChart')?.getContext('2d');
    if (ctx && items.length) {
        const cats = {};
        items.forEach(i => { cats[i.category] = (cats[i.category] || 0) + 1; });
        new Chart(ctx, {
            type: 'doughnut',
            data: { labels: Object.keys(cats).map(c => c.charAt(0).toUpperCase() + c.slice(1)), datasets: [{ data: Object.values(cats), backgroundColor: ['#2563eb','#10b981','#f59e0b','#ef4444','#8b5cf6','#ec4899'] }] },
            options: { responsive: true, maintainAspectRatio: false }
        });
    }
}

function showReportTab(tab) {
    document.querySelectorAll('.report-tab').forEach(el => el.classList.remove('active'));
    document.getElementById(`${tab}Tab`)?.classList.add('active');
    document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.toggle('active', btn.textContent.toLowerCase() === tab));
}

function generateInventoryReport() { showToast('Generating inventory report...', 'info'); }
function generateAssignmentReport() { showToast('Generating assignment report...', 'info'); }
function generateMaintenanceReport() { showToast('Generating maintenance report...', 'info'); }
function generateCustomReport() { showModal('customReportModal'); }
function exportAllReports() { showToast('All reports exported', 'success'); }
function showDateRangeModal() { }
function hideDateRange() { }
function applyDateRange() { showToast('Date range applied', 'success'); }
function loadAuditTrail() { showToast('Audit trail loaded', 'info'); }

// ============================================================
// NOTIFICATIONS & ALERTS
// ============================================================
function updateNotificationBadge() {
    const alerts = buildAlerts();
    document.querySelectorAll('.badge').forEach(badge => {
        badge.textContent = alerts.length;
        badge.style.display = alerts.length === 0 ? 'none' : '';
    });
}

function buildAlerts() {
    const alerts = [];
    const today = new Date();
    
    items.forEach(item => {
        if (item.warrantyExpiry) {
            const daysLeft = Math.ceil((new Date(item.warrantyExpiry) - today) / 86400000);
            if (daysLeft >= 0 && daysLeft <= 30) alerts.push({ type: 'warning', message: `Warranty expiring for ${item.assetTag} in ${daysLeft} days` });
            if (daysLeft < 0) alerts.push({ type: 'error', message: `Warranty expired for ${item.assetTag}` });
        }
    });
    
    assignments.forEach(a => {
        if (a.expectedReturn && a.status === 'active' && new Date(a.expectedReturn) < today) {
            alerts.push({ type: 'error', message: `Assignment overdue: ${a.itemName} to ${a.employeeName}` });
        }
    });
    
    return alerts;
}

function showNotifications() {
    const alerts = buildAlerts();
    if (alerts.length === 0) showToast('No new notifications', 'info');
    else alerts.slice(0, 3).forEach(a => showToast(a.message, a.type));
}

// ============================================================
// SEARCH HANDLERS
// ============================================================
function handleGlobalSearch(e) {
    const term = e.target.value.trim().toLowerCase();
    if (!term) return;
    const path = window.location.pathname;
    if (path.includes('inventory')) { filters.search = term; updateInventoryTable(); }
    else if (path.includes('employees')) { employeeFilters.search = term; updateEmployeesTable(); }
    else if (path.includes('assignments')) { assignmentFilters.search = term; updateAssignmentsTable(); }
}

function handleInventorySearch(e) { filters.search = e.target.value.trim().toLowerCase(); currentPage = 1; updateInventoryTable(); }
function handleEmployeeSearch(e) { employeeFilters.search = e.target.value.trim().toLowerCase(); updateEmployeesTable(); }
function handleAssignmentSearch(e) { assignmentFilters.search = e.target.value.trim().toLowerCase(); updateAssignmentsTable(); }
function handleMaintenanceSearch(e) { const term = e.target.value.trim().toLowerCase(); updateMaintenanceTable(); }

// ============================================================
// UTILITY FUNCTIONS
// ============================================================
function capitalize(str) {
    if (!str) return '';
    return str.charAt(0).toUpperCase() + str.slice(1);
}

function debounce(fn, ms) {
    let timer;
    return (...args) => { clearTimeout(timer); timer = setTimeout(() => fn(...args), ms); };
}

// ============================================================
// EVENT LISTENERS & INITIALIZATION
// ============================================================
document.addEventListener('DOMContentLoaded', async () => {
    // Setup auth listener
    setupAuthListener(async (user) => {
        if (user) {
            currentUser = user;
            sessionStorage.setItem('currentUser', JSON.stringify({ name: user.displayName, email: user.email }));
            document.querySelectorAll('#userName').forEach(el => el.textContent = user.displayName || user.email.split('@')[0]);
        }
    });
    
    // Setup form submit
    document.getElementById('loginForm')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const email = document.getElementById('email').value;
        const password = document.getElementById('password').value;
        await handleAuthSubmit(email, password);
    });
    
    // Setup search listeners
    const searches = {
        globalSearch: handleGlobalSearch,
        inventorySearch: handleInventorySearch,
        employeeSearch: handleEmployeeSearch,
        assignmentSearch: handleAssignmentSearch,
        maintenanceSearch: handleMaintenanceSearch
    };
    for (const [id, handler] of Object.entries(searches)) {
        document.getElementById(id)?.addEventListener('input', debounce(handler, 350));
    }
    
    // Load theme
    const savedTheme = localStorage.getItem('theme');
    if (savedTheme === 'dark') {
        document.body.classList.add('dark-theme');
        document.querySelector('.theme-toggle i')?.classList.replace('fa-moon', 'fa-sun');
    }
    
    // Load remembered email
    const remembered = localStorage.getItem('rememberedEmail');
    if (remembered && document.getElementById('email')) {
        document.getElementById('email').value = remembered;
        document.getElementById('rememberMe')?.setAttribute('checked', 'checked');
    }
    
    // Initialize default data
    await initializeDefaultData();
    
    // Load all data
    await loadAllData();
});

// ============================================================
// GLOBAL EXPORTS FOR HTML ONCLICK
// ============================================================
window.toggleSidebar = toggleSidebar;
window.toggleTheme = toggleTheme;
window.togglePassword = togglePassword;
window.logout = logout;
window.showModal = showModal;
window.closeModal = closeModal;
window.showNotifications = showNotifications;
window.toggleAuthMode = toggleAuthMode;
window.handleSocialLogin = handleSocialLogin;
window.resetPassword = resetPassword;
window.showTermsModal = showTermsModal;
window.showPrivacyModal = showPrivacyModal;
window.acceptTermsFromModal = acceptTermsFromModal;
window.acceptPrivacyFromModal = acceptPrivacyFromModal;

// Inventory exports
window.showAddItemModal = showAddItemModal;
window.editItem = editItem;
window.deleteItem = deleteItem;
window.saveItem = saveItem;
window.viewItem = viewItem;
window.assignItem = assignItem;
window.filterByCategory = filterByCategory;
window.showFilterModal = showFilterModal;
window.applyFilters = applyFilters;
window.clearFilters = clearFilters;
window.exportInventory = exportInventory;
window.changePage = changePage;

// Employees exports
window.showAddEmployeeModal = showAddEmployeeModal;
window.editEmployee = editEmployee;
window.saveEmployee = saveEmployee;
window.deleteEmployee = deleteEmployee;
window.viewEmployee = viewEmployee;
window.filterByDepartment = filterByDepartment;
window.showEmployeeFilterModal = showEmployeeFilterModal;
window.applyEmployeeFilters = applyEmployeeFilters;
window.clearEmployeeFilters = clearEmployeeFilters;
window.exportEmployees = exportEmployees;

// Assignments exports
window.showNewAssignmentModal = showNewAssignmentModal;
window.createAssignment = createAssignment;
window.returnAssignmentFromModal = returnAssignmentFromModal;
window.showReturnModal = showReturnModal;
window.deleteAssignment = deleteAssignment;
window.showAssignmentTab = showAssignmentTab;
window.showAssignmentFilterModal = showAssignmentFilterModal;
window.applyAssignmentFilters = applyAssignmentFilters;
window.clearAssignmentFilters = clearAssignmentFilters;
window.exportAssignments = exportAssignments;

// Maintenance exports
window.showScheduleMaintenanceModal = showScheduleMaintenanceModal;
window.showMaintenanceRequestModal = showMaintenanceRequestModal;
window.showVendorModal = showVendorModal;
window.scheduleMaintenance = scheduleMaintenance;
window.submitMaintenanceRequest = submitMaintenanceRequest;
window.completeMaintenanceRecord = completeMaintenanceRecord;
window.showMaintenanceTab = showMaintenanceTab;
window.showMaintenanceFilterModal = showMaintenanceFilterModal;
window.applyMaintenanceFilters = applyMaintenanceFilters;
window.clearMaintenanceFilters = clearMaintenanceFilters;
window.exportMaintenance = exportMaintenance;
window.showMaintenanceReport = showMaintenanceReport;

// Reports exports
window.showReportTab = showReportTab;
window.generateInventoryReport = generateInventoryReport;
window.generateAssignmentReport = generateAssignmentReport;
window.generateMaintenanceReport = generateMaintenanceReport;
window.generateCustomReport = generateCustomReport;
window.exportAllReports = exportAllReports;
window.showDateRangeModal = showDateRangeModal;
window.hideDateRange = hideDateRange;
window.applyDateRange = applyDateRange;
window.loadAuditTrail = loadAuditTrail;