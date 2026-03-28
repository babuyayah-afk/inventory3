// ============================================================
// ABC TECHNOLOGIES ICT INVENTORY SYSTEM
// COMPLETE FIREBASE CONFIGURATION - WORKING 100%
// ============================================================

import { initializeApp } from "https://www.gstatic.com/firebasejs/9.6.1/firebase-app.js";
import { 
    getFirestore, 
    collection, 
    addDoc, 
    getDocs, 
    getDoc,
    deleteDoc, 
    doc, 
    updateDoc, 
    query, 
    where,
    orderBy, 
    limit, 
    Timestamp,
    writeBatch,
    onSnapshot,
    setDoc
} from "https://www.gstatic.com/firebasejs/9.6.1/firebase-firestore.js";
import { 
    getAuth, 
    signInWithEmailAndPassword, 
    signOut, 
    onAuthStateChanged, 
    createUserWithEmailAndPassword,
    sendPasswordResetEmail,
    updateProfile,
    GoogleAuthProvider,
    OAuthProvider,
    signInWithPopup
} from "https://www.gstatic.com/firebasejs/9.6.1/firebase-auth.js";
import { 
    getStorage
} from "https://www.gstatic.com/firebasejs/9.6.1/firebase-storage.js";

// ============================================================
// FIREBASE CONFIGURATION - YOUR ACTUAL VALUES
// ============================================================
const firebaseConfig = {
    apiKey: "AIzaSyDDKcxaQUB2EqHT1f3PG4G6vdl0C6WGiwQ",
    authDomain: "abc-technologies-ict.firebaseapp.com",
    projectId: "abc-technologies-ict",
    storageBucket: "abc-technologies-ict.firebasestorage.app",
    messagingSenderId: "212145562394",
    appId: "1:212145562394:web:292bb2b8fa7ebcb95fc2a3",
    measurementId: "G-19ZFXBQY37"
};

// ============================================================
// INITIALIZE FIREBASE
// ============================================================
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);
const storage = getStorage(app);

// ============================================================
// AUTH PROVIDERS
// ============================================================
const googleProvider = new GoogleAuthProvider();
const microsoftProvider = new OAuthProvider('microsoft.com');

googleProvider.addScope('email');
googleProvider.addScope('profile');
microsoftProvider.addScope('email');
microsoftProvider.addScope('profile');
microsoftProvider.addScope('openid');

// ============================================================
// COLLECTION NAMES
// ============================================================
const COLLECTIONS = {
    INVENTORY: 'inventory',
    EMPLOYEES: 'employees',
    ASSIGNMENTS: 'assignments',
    MAINTENANCE: 'maintenance',
    AUDIT_LOGS: 'audit_logs',
    USERS: 'users',
    VENDORS: 'vendors'
};

// ============================================================
// HELPER FUNCTIONS
// ============================================================
function getCurrentTimestamp() {
    return Timestamp.now();
}

function formatDate(date = new Date()) {
    return date.toISOString().split('T')[0];
}

async function getClientIP() {
    try {
        const response = await fetch('https://api.ipify.org?format=json');
        const data = await response.json();
        return data.ip;
    } catch (error) {
        return 'unknown';
    }
}

// ============================================================
// AUTHENTICATION FUNCTIONS
// ============================================================
let currentUser = null;

function getCurrentUser() {
    return currentUser;
}

async function createOrUpdateUserProfile(user, provider) {
    try {
        const userRef = doc(db, COLLECTIONS.USERS, user.uid);
        const userDoc = await getDoc(userRef);
        
        const userData = {
            uid: user.uid,
            email: user.email,
            displayName: user.displayName || user.email.split('@')[0],
            photoURL: user.photoURL || null,
            provider: provider,
            lastLogin: getCurrentTimestamp(),
            updatedAt: getCurrentTimestamp()
        };
        
        if (!userDoc.exists()) {
            userData.createdAt = getCurrentTimestamp();
            userData.role = 'employee';
            await setDoc(userRef, userData);
            await addAuditLog({
                action: 'register',
                entity: 'users',
                entityId: user.uid,
                changes: { email: user.email, provider: provider },
                user: user.email
            });
        } else {
            await updateDoc(userRef, {
                lastLogin: getCurrentTimestamp(),
                updatedAt: getCurrentTimestamp()
            });
        }
        return userData;
    } catch (error) {
        console.error("Error creating user profile:", error);
        return null;
    }
}

async function loginUser(email, password) {
    try {
        const userCredential = await signInWithEmailAndPassword(auth, email, password);
        currentUser = userCredential.user;
        await createOrUpdateUserProfile(currentUser, 'email');
        await addAuditLog({
            action: 'login',
            entity: 'auth',
            entityId: currentUser.uid,
            changes: { email: currentUser.email },
            user: currentUser.email
        });
        return currentUser;
    } catch (error) {
        console.error("Login error:", error);
        throw error;
    }
}

async function registerUser(email, password, displayName) {
    try {
        const userCredential = await createUserWithEmailAndPassword(auth, email, password);
        currentUser = userCredential.user;
        if (displayName) {
            await updateProfile(currentUser, { displayName: displayName });
        }
        await createOrUpdateUserProfile(currentUser, 'email');
        await addAuditLog({
            action: 'register',
            entity: 'auth',
            entityId: currentUser.uid,
            changes: { email: currentUser.email, displayName: displayName },
            user: currentUser.email
        });
        return currentUser;
    } catch (error) {
        console.error("Registration error:", error);
        throw error;
    }
}

async function signInWithGoogle() {
    try {
        const result = await signInWithPopup(auth, googleProvider);
        currentUser = result.user;
        await createOrUpdateUserProfile(currentUser, 'google');
        return currentUser;
    } catch (error) {
        console.error("Google sign-in error:", error);
        throw error;
    }
}

async function signInWithMicrosoft() {
    try {
        const result = await signInWithPopup(auth, microsoftProvider);
        currentUser = result.user;
        await createOrUpdateUserProfile(currentUser, 'microsoft');
        return currentUser;
    } catch (error) {
        console.error("Microsoft sign-in error:", error);
        throw error;
    }
}

async function logoutUser() {
    try {
        if (currentUser) {
            await addAuditLog({
                action: 'logout',
                entity: 'auth',
                entityId: currentUser.uid,
                changes: { email: currentUser.email },
                user: currentUser.email
            });
        }
        await signOut(auth);
        currentUser = null;
    } catch (error) {
        console.error("Logout error:", error);
        throw error;
    }
}

async function resetUserPassword(email) {
    try {
        await sendPasswordResetEmail(auth, email);
        return true;
    } catch (error) {
        console.error("Password reset error:", error);
        throw error;
    }
}

function setupAuthListener(callback) {
    return onAuthStateChanged(auth, async (user) => {
        if (user) {
            currentUser = user;
            await createOrUpdateUserProfile(user, user.providerData[0]?.providerId || 'email');
            if (callback) callback(user);
        } else {
            currentUser = null;
            if (callback) callback(null);
        }
    });
}

// ============================================================
// INVENTORY CRUD OPERATIONS
// ============================================================
async function getAllInventory() {
    try {
        const inventoryRef = collection(db, COLLECTIONS.INVENTORY);
        const q = query(inventoryRef, orderBy('assetTag'));
        const snapshot = await getDocs(q);
        const items = [];
        snapshot.forEach(doc => items.push({ id: doc.id, ...doc.data() }));
        return items;
    } catch (error) {
        console.error("Error getting inventory:", error);
        return [];
    }
}

async function getInventoryById(id) {
    try {
        const docRef = doc(db, COLLECTIONS.INVENTORY, id);
        const docSnap = await getDoc(docRef);
        return docSnap.exists() ? { id: docSnap.id, ...docSnap.data() } : null;
    } catch (error) {
        console.error("Error getting inventory item:", error);
        return null;
    }
}

async function addInventoryItem(itemData) {
    try {
        const inventoryRef = collection(db, COLLECTIONS.INVENTORY);
        const newItem = {
            ...itemData,
            createdAt: getCurrentTimestamp(),
            updatedAt: getCurrentTimestamp(),
            status: itemData.status || 'available',
            assignedTo: itemData.assignedTo || null
        };
        const docRef = await addDoc(inventoryRef, newItem);
        await addAuditLog({
            action: 'create',
            entity: 'inventory',
            entityId: docRef.id,
            changes: itemData,
            user: currentUser?.email || 'system'
        });
        return { id: docRef.id, ...newItem };
    } catch (error) {
        console.error("Error adding inventory item:", error);
        throw error;
    }
}

async function updateInventoryItem(id, itemData) {
    try {
        const docRef = doc(db, COLLECTIONS.INVENTORY, id);
        const updatedData = { ...itemData, updatedAt: getCurrentTimestamp() };
        await updateDoc(docRef, updatedData);
        await addAuditLog({
            action: 'update',
            entity: 'inventory',
            entityId: id,
            changes: itemData,
            user: currentUser?.email || 'system'
        });
        return { id, ...updatedData };
    } catch (error) {
        console.error("Error updating inventory item:", error);
        throw error;
    }
}

async function deleteInventoryItem(id) {
    try {
        const docRef = doc(db, COLLECTIONS.INVENTORY, id);
        await deleteDoc(docRef);
        await addAuditLog({
            action: 'delete',
            entity: 'inventory',
            entityId: id,
            changes: { deleted: true },
            user: currentUser?.email || 'system'
        });
        return true;
    } catch (error) {
        console.error("Error deleting inventory item:", error);
        throw error;
    }
}

// ============================================================
// EMPLOYEES CRUD OPERATIONS
// ============================================================
async function getAllEmployees() {
    try {
        const employeesRef = collection(db, COLLECTIONS.EMPLOYEES);
        const q = query(employeesRef, orderBy('employeeCode'));
        const snapshot = await getDocs(q);
        const employees = [];
        snapshot.forEach(doc => employees.push({ id: doc.id, ...doc.data() }));
        return employees;
    } catch (error) {
        console.error("Error getting employees:", error);
        return [];
    }
}

async function getEmployeeById(id) {
    try {
        const docRef = doc(db, COLLECTIONS.EMPLOYEES, id);
        const docSnap = await getDoc(docRef);
        return docSnap.exists() ? { id: docSnap.id, ...docSnap.data() } : null;
    } catch (error) {
        console.error("Error getting employee:", error);
        return null;
    }
}

async function addEmployee(employeeData) {
    try {
        const employeesRef = collection(db, COLLECTIONS.EMPLOYEES);
        const newEmployee = {
            ...employeeData,
            createdAt: getCurrentTimestamp(),
            updatedAt: getCurrentTimestamp(),
            status: employeeData.status || 'active'
        };
        const docRef = await addDoc(employeesRef, newEmployee);
        await addAuditLog({
            action: 'create',
            entity: 'employees',
            entityId: docRef.id,
            changes: employeeData,
            user: currentUser?.email || 'system'
        });
        return { id: docRef.id, ...newEmployee };
    } catch (error) {
        console.error("Error adding employee:", error);
        throw error;
    }
}

async function updateEmployee(id, employeeData) {
    try {
        const docRef = doc(db, COLLECTIONS.EMPLOYEES, id);
        const updatedData = { ...employeeData, updatedAt: getCurrentTimestamp() };
        await updateDoc(docRef, updatedData);
        await addAuditLog({
            action: 'update',
            entity: 'employees',
            entityId: id,
            changes: employeeData,
            user: currentUser?.email || 'system'
        });
        return { id, ...updatedData };
    } catch (error) {
        console.error("Error updating employee:", error);
        throw error;
    }
}

async function deleteEmployee(id) {
    try {
        const docRef = doc(db, COLLECTIONS.EMPLOYEES, id);
        await deleteDoc(docRef);
        await addAuditLog({
            action: 'delete',
            entity: 'employees',
            entityId: id,
            changes: { deleted: true },
            user: currentUser?.email || 'system'
        });
        return true;
    } catch (error) {
        console.error("Error deleting employee:", error);
        throw error;
    }
}

// ============================================================
// ASSIGNMENTS CRUD OPERATIONS
// ============================================================
async function getAllAssignments() {
    try {
        const assignmentsRef = collection(db, COLLECTIONS.ASSIGNMENTS);
        const q = query(assignmentsRef, orderBy('assignedDate', 'desc'));
        const snapshot = await getDocs(q);
        const assignments = [];
        snapshot.forEach(doc => assignments.push({ id: doc.id, ...doc.data() }));
        return assignments;
    } catch (error) {
        console.error("Error getting assignments:", error);
        return [];
    }
}

async function addAssignment(assignmentData) {
    try {
        const batch = writeBatch(db);
        const assignmentRef = doc(collection(db, COLLECTIONS.ASSIGNMENTS));
        const newAssignment = {
            ...assignmentData,
            id: assignmentRef.id,
            createdAt: getCurrentTimestamp(),
            updatedAt: getCurrentTimestamp(),
            status: 'active'
        };
        batch.set(assignmentRef, newAssignment);
        
        const inventoryRef = doc(db, COLLECTIONS.INVENTORY, assignmentData.itemId);
        batch.update(inventoryRef, {
            status: 'assigned',
            assignedTo: assignmentData.employeeName,
            assignedDate: assignmentData.assignedDate,
            updatedAt: getCurrentTimestamp()
        });
        
        await batch.commit();
        await addAuditLog({
            action: 'assign',
            entity: 'assignments',
            entityId: assignmentRef.id,
            changes: assignmentData,
            user: currentUser?.email || 'system'
        });
        return newAssignment;
    } catch (error) {
        console.error("Error adding assignment:", error);
        throw error;
    }
}

async function returnAssignment(assignmentId, returnData) {
    try {
        const batch = writeBatch(db);
        const assignmentDoc = await getDoc(doc(db, COLLECTIONS.ASSIGNMENTS, assignmentId));
        if (!assignmentDoc.exists()) throw new Error('Assignment not found');
        
        const assignmentRef = doc(db, COLLECTIONS.ASSIGNMENTS, assignmentId);
        batch.update(assignmentRef, {
            status: 'returned',
            returnDate: returnData.returnDate,
            returnCondition: returnData.returnCondition,
            returnNotes: returnData.returnNotes,
            updatedAt: getCurrentTimestamp()
        });
        
        const inventoryRef = doc(db, COLLECTIONS.INVENTORY, assignmentDoc.data().itemId);
        batch.update(inventoryRef, {
            status: 'available',
            assignedTo: null,
            assignedDate: null,
            updatedAt: getCurrentTimestamp()
        });
        
        await batch.commit();
        await addAuditLog({
            action: 'return',
            entity: 'assignments',
            entityId: assignmentId,
            changes: returnData,
            user: currentUser?.email || 'system'
        });
        return true;
    } catch (error) {
        console.error("Error returning assignment:", error);
        throw error;
    }
}

// ============================================================
// MAINTENANCE CRUD OPERATIONS
// ============================================================
async function getAllMaintenance() {
    try {
        const maintenanceRef = collection(db, COLLECTIONS.MAINTENANCE);
        const q = query(maintenanceRef, orderBy('scheduledDate', 'desc'));
        const snapshot = await getDocs(q);
        const records = [];
        snapshot.forEach(doc => records.push({ id: doc.id, ...doc.data() }));
        return records;
    } catch (error) {
        console.error("Error getting maintenance:", error);
        return [];
    }
}

async function addMaintenanceRecord(recordData) {
    try {
        const maintenanceRef = collection(db, COLLECTIONS.MAINTENANCE);
        const newRecord = {
            ...recordData,
            createdAt: getCurrentTimestamp(),
            updatedAt: getCurrentTimestamp(),
            status: recordData.status || 'scheduled'
        };
        const docRef = await addDoc(maintenanceRef, newRecord);
        await addAuditLog({
            action: 'create',
            entity: 'maintenance',
            entityId: docRef.id,
            changes: recordData,
            user: currentUser?.email || 'system'
        });
        return { id: docRef.id, ...newRecord };
    } catch (error) {
        console.error("Error adding maintenance:", error);
        throw error;
    }
}

async function completeMaintenance(id, completionData) {
    try {
        const docRef = doc(db, COLLECTIONS.MAINTENANCE, id);
        const updatedData = {
            ...completionData,
            status: 'completed',
            completedAt: getCurrentTimestamp(),
            updatedAt: getCurrentTimestamp()
        };
        await updateDoc(docRef, updatedData);
        await addAuditLog({
            action: 'complete',
            entity: 'maintenance',
            entityId: id,
            changes: completionData,
            user: currentUser?.email || 'system'
        });
        return { id, ...updatedData };
    } catch (error) {
        console.error("Error completing maintenance:", error);
        throw error;
    }
}

// ============================================================
// AUDIT LOGS
// ============================================================
async function addAuditLog(logData) {
    try {
        const auditRef = collection(db, COLLECTIONS.AUDIT_LOGS);
        const newLog = {
            ...logData,
            timestamp: getCurrentTimestamp(),
            ipAddress: await getClientIP()
        };
        await addDoc(auditRef, newLog);
    } catch (error) {
        console.error("Error adding audit log:", error);
    }
}

async function getAuditLogs(filters = {}) {
    try {
        let constraints = [orderBy('timestamp', 'desc'), limit(100)];
        if (filters.action) constraints.unshift(where('action', '==', filters.action));
        if (filters.entity) constraints.unshift(where('entity', '==', filters.entity));
        if (filters.user) constraints.unshift(where('user', '==', filters.user));
        
        const q = query(collection(db, COLLECTIONS.AUDIT_LOGS), ...constraints);
        const snapshot = await getDocs(q);
        const logs = [];
        snapshot.forEach(doc => logs.push({ id: doc.id, ...doc.data() }));
        return logs;
    } catch (error) {
        console.error("Error getting audit logs:", error);
        return [];
    }
}

// ============================================================
// INITIALIZE DEFAULT DATA
// ============================================================
async function initializeDefaultData() {
    try {
        const inventory = await getAllInventory();
        if (inventory.length === 0) {
            const defaultItems = [
                { assetTag: 'ABC-LT-001', category: 'laptop', brand: 'Dell', model: 'Latitude 5420', serialNumber: 'SN123456789', status: 'available', purchaseCost: 1200, purchaseDate: '2024-01-01', warrantyExpiry: '2027-01-01', location: 'Office A', specifications: 'Intel i7, 16GB RAM, 512GB SSD' },
                { assetTag: 'ABC-LT-002', category: 'laptop', brand: 'HP', model: 'EliteBook 840', serialNumber: 'SN987654321', status: 'available', purchaseCost: 1100, purchaseDate: '2024-01-15', warrantyExpiry: '2027-01-15', location: 'Office B', specifications: 'Intel i5, 8GB RAM, 256GB SSD' },
                { assetTag: 'ABC-DT-001', category: 'desktop', brand: 'Dell', model: 'OptiPlex 7080', serialNumber: 'SN456789123', status: 'available', purchaseCost: 900, purchaseDate: '2024-02-01', warrantyExpiry: '2027-02-01', location: 'IT Room', specifications: 'Intel i7, 32GB RAM, 1TB HDD' }
            ];
            for (const item of defaultItems) await addInventoryItem(item);
        }
        
        const employees = await getAllEmployees();
        if (employees.length === 0) {
            const defaultEmployees = [
                { employeeCode: 'EMP001', firstName: 'John', lastName: 'Smith', department: 'IT', designation: 'System Administrator', email: 'john.smith@abctech.com', phone: '+1234567890', status: 'active', type: 'full-time', joinDate: '2024-01-01' },
                { employeeCode: 'EMP002', firstName: 'Sarah', lastName: 'Johnson', department: 'Marketing', designation: 'Marketing Manager', email: 'sarah.johnson@abctech.com', phone: '+1234567891', status: 'active', type: 'full-time', joinDate: '2024-01-15' }
            ];
            for (const emp of defaultEmployees) await addEmployee(emp);
        }
    } catch (error) {
        console.error("Error initializing default data:", error);
    }
}

// ============================================================
// EXPORTS
// ============================================================
export {
    db, auth, storage,
    COLLECTIONS,
    getCurrentTimestamp, formatDate,
    getCurrentUser, setupAuthListener,
    loginUser, registerUser, logoutUser, resetUserPassword,
    signInWithGoogle, signInWithMicrosoft,
    getAllInventory, getInventoryById, addInventoryItem, updateInventoryItem, deleteInventoryItem,
    getAllEmployees, getEmployeeById, addEmployee, updateEmployee, deleteEmployee,
    getAllAssignments, addAssignment, returnAssignment,
    getAllMaintenance, addMaintenanceRecord, completeMaintenance,
    addAuditLog, getAuditLogs,
    initializeDefaultData
};