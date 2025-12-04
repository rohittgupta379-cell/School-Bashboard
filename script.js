/* script.js - EduManage lightweight SPA (localStorage-backed) */
(() => {
  // --- helpers ---
  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => Array.from(root.querySelectorAll(s));
  const el = (tag, props = {}, ...kids) => { const e = document.createElement(tag); Object.assign(e, props); kids.forEach(k => typeof k === 'string' ? e.appendChild(document.createTextNode(k)) : e && e.appendChild(k)); return e; };

  // --- DB ---
  const DB_KEY = 'edumanage_v1';
const seed = {
  users: [
    { 
      email: 'schooladmin@gmail.com', 
      password: 'school123', 
      name: 'Admin' 
    }
  ],
  currentUser: null,
  students: [
    { roll: '101', name: 'Aisha Khan', class: '10A', guardian: 'Mr Khan', contact: '9876543210' },
    { roll: '102', name: 'Ravi Patel', class: '10A', guardian: 'Mrs Patel', contact: '9876501234' }
  ],
  teachers: [
    { id: 'T01', name: 'Mrs. Sharma', subject: 'Maths', email: 'sharma@school.com', phone: '9000000001' }
  ],
  classes: [
    { name: '10A', room: 'A1', teacher: 'Mrs. Sharma', schedule: 'Mon-Fri 9:00-10:00' }
  ],
  announcements: [
    { id: Date.now(), title: 'Welcome back!', body: 'School reopens on Monday.' }
  ],
  attendance: {},
  school: { name: 'Your School', address: '' }
};


  const load = () => {
    try {
      const raw = localStorage.getItem(DB_KEY);
      return raw ? JSON.parse(raw) : JSON.parse(JSON.stringify(seed));
    } catch {
      return JSON.parse(JSON.stringify(seed));
    }
  };
  const save = (db) => localStorage.setItem(DB_KEY, JSON.stringify(db));
  let DB = load();

  // --- DOM refs ---
  const navItems = $$('.nav-item');
  const views = $$('.view');
  const loginScreen = $('#loginScreen');
  const loginBtn = $('#loginBtn');
  const loginEmail = $('#loginEmail');
  const loginPassword = $('#loginPassword');
  const userName = $('#userName');
  const modal = $('#modal');
  const modalTitle = $('#modalTitle');
  const modalBody = $('#modalBody');
  const modalConfirm = $('#modalConfirm');
  const modalCancel = $('#modalCancel');
  const modalClose = $('#modalClose');

  // tables & lists
  const studentsTbody = $('#studentsTable tbody');
  const teachersTbody = $('#teachersTable tbody');
  const classesTbody = $('#classesTable tbody');
  const announcementsList = $('#announcementsList');
  const recentAnnouncements = $('#recentAnnouncements');
  const upcomingClasses = $('#upcomingClasses');

  // inputs & filters
  const studentSearch = $('#studentSearch');
  const studentClassFilter = $('#studentClassFilter');
  const teacherSearch = $('#teacherSearch');
  const classSearch = $('#classSearch');
  const attendanceClassFilter = $('#attendanceClassFilter');
  const attendanceDate = $('#attendanceDate');
  const attendanceTbody = $('#attendanceTable tbody');

  // top KPIs
  const kpiStudents = $('#kpi-students');
  const kpiTeachers = $('#kpi-teachers');
  const kpiClasses = $('#kpi-classes');
  const kpiAttendance = $('#kpi-attendance');

  // --- Auth ---
  function showLogin(flag) { loginScreen.classList.toggle('hidden', !flag); }
  loginBtn.addEventListener('click', () => {
    const email = loginEmail.value.trim();
    const pw = loginPassword.value;
    const user = DB.users.find(u => u.email === email && u.password === pw);
    if (user) {
      DB.currentUser = { email: user.email, name: user.name };
      save(DB);
      renderAll();
    } else {
      alert('Invalid credentials. Demo: admin@example.com / admin');
    }
  });

  // --- Navigation ---
  navItems.forEach(btn => {
    btn.addEventListener('click', (e) => {
      const viewName = btn.dataset.view;
      if (viewName === 'logout') {
        DB.currentUser = null; save(DB); renderAll(); return;
      }
      navItems.forEach(n => n.classList.remove('active'));
      btn.classList.add('active');
      views.forEach(v => v.classList.remove('active'));
      const target = document.getElementById('view-' + viewName);
      if (target) target.classList.add('active');
      if (viewName === 'dashboard') renderDashboard();
    });
  });

  // --- Modal helpers ---
  function openModal(title, contentNode, onConfirm) {
    modalTitle.textContent = title;
    modalBody.innerHTML = '';
    if (typeof contentNode === 'string') modalBody.innerHTML = contentNode;
    else modalBody.appendChild(contentNode);
    modal.classList.remove('hidden');
    modalConfirm.onclick = () => { try { onConfirm && onConfirm(); } finally { modal.classList.add('hidden'); } };
    modalCancel.onclick = () => modal.classList.add('hidden');
    modalClose.onclick = () => modal.classList.add('hidden');
  }

  // --- Students CRUD ---
  function renderStudents() {
    studentsTbody.innerHTML = '';
    const filterClass = studentClassFilter.value;
    const q = (studentSearch.value || '').trim().toLowerCase();
    const data = DB.students.filter(s => (!filterClass || filterClass === s.class) && (!q || (s.name + ' ' + s.roll + ' ' + s.class).toLowerCase().includes(q)));
    if (data.length === 0) {
      studentsTbody.innerHTML = '<tr><td colspan="6" class="empty">No students</td></tr>'; return;
    }
    data.forEach(s => {
      const tr = el('tr');
      tr.innerHTML = `<td>${s.roll}</td><td>${s.name}</td><td>${s.class}</td><td>${s.guardian}</td><td>${s.contact}</td>
        <td>
          <button class="action-btn edit-student" data-roll="${s.roll}">Edit</button>
          <button class="action-btn del-student" data-roll="${s.roll}">Delete</button>
        </td>`;
      studentsTbody.appendChild(tr);
    });
  }

  $('#addStudentBtn').addEventListener('click', () => {
    const form = el('div');
    form.innerHTML = `
      <div class="form-row"><label>Roll no.</label><input id="_roll" /></div>
      <div class="form-row"><label>Name</label><input id="_name" /></div>
      <div class="form-row"><label>Class</label><input id="_class" /></div>
      <div class="form-row"><label>Guardian</label><input id="_guardian" /></div>
      <div class="form-row"><label>Contact</label><input id="_contact" /></div>
    `;
    openModal('Add student', form, () => {
      const s = {
        roll: $('#_roll', form).value.trim(),
        name: $('#_name', form).value.trim(),
        class: $('#_class', form).value.trim(),
        guardian: $('#_guardian', form).value.trim(),
        contact: $('#_contact', form).value.trim()
      };
      if (!s.roll || !s.name) { alert('Roll and name required'); return; }
      if (DB.students.some(x => x.roll === s.roll)) { alert('Roll already exists'); return; }
      DB.students.push(s); save(DB); renderStudents(); renderDashboard(); populateFilters();
    });
  });

  studentsTbody.addEventListener('click', (ev) => {
    const b = ev.target.closest('button'); if (!b) return;
    if (b.classList.contains('edit-student')) {
      const roll = b.dataset.roll; const st = DB.students.find(x => x.roll === roll); if (!st) return;
      const form = el('div'); form.innerHTML = `
        <div class="form-row"><label>Roll no.</label><input id="_roll" value="${st.roll}" disabled/></div>
        <div class="form-row"><label>Name</label><input id="_name" value="${st.name}" /></div>
        <div class="form-row"><label>Class</label><input id="_class" value="${st.class}" /></div>
        <div class="form-row"><label>Guardian</label><input id="_guardian" value="${st.guardian}" /></div>
        <div class="form-row"><label>Contact</label><input id="_contact" value="${st.contact}" /></div>
      `;
      openModal('Edit student', form, () => {
        st.name = $('#_name', form).value.trim(); st.class = $('#_class', form).value.trim(); st.guardian = $('#_guardian', form).value.trim(); st.contact = $('#_contact', form).value.trim();
        save(DB); renderStudents(); renderDashboard(); populateFilters();
      });
    } else if (b.classList.contains('del-student')) {
      const roll = b.dataset.roll;
      if (confirm('Delete student?')) { DB.students = DB.students.filter(x => x.roll !== roll); save(DB); renderStudents(); renderDashboard(); populateFilters(); }
    }
  });

  // --- Teachers CRUD ---
  function renderTeachers() {
    teachersTbody.innerHTML = '';
    const q = (teacherSearch.value || '').trim().toLowerCase();
    const data = DB.teachers.filter(t => !q || (t.name + ' ' + (t.subject || '')).toLowerCase().includes(q));
    if (data.length === 0) { teachersTbody.innerHTML = '<tr><td colspan="6" class="empty">No teachers</td></tr>'; return; }
    data.forEach(t => {
      const tr = el('tr');
      tr.innerHTML = `<td>${t.id || ''}</td><td>${t.name}</td><td>${t.subject || ''}</td><td>${t.email || ''}</td><td>${t.phone || ''}</td>
        <td>
          <button class="action-btn edit-teacher" data-id="${t.id}">Edit</button>
          <button class="action-btn del-teacher" data-id="${t.id}">Delete</button>
        </td>`;
      teachersTbody.appendChild(tr);
    });
  }

  $('#addTeacherBtn').addEventListener('click', () => {
    const form = el('div'); form.innerHTML = `
      <div class="form-row"><label>Emp ID</label><input id="_id" /></div>
      <div class="form-row"><label>Name</label><input id="_name" /></div>
      <div class="form-row"><label>Subject</label><input id="_subject" /></div>
      <div class="form-row"><label>Email</label><input id="_email" /></div>
      <div class="form-row"><label>Phone</label><input id="_phone" /></div>
    `;
    openModal('Add teacher', form, () => {
      const t = { id: $('#_id', form).value.trim() || ('T' + (Math.random() * 1e6 | 0)), name: $('#_name', form).value.trim(), subject: $('#_subject', form).value.trim(), email: $('#_email', form).value.trim(), phone: $('#_phone', form).value.trim() };
      if (!t.name) { alert('Name required'); return; }
      DB.teachers.push(t); save(DB); renderTeachers(); renderDashboard(); populateFilters();
    });
  });

  teachersTbody.addEventListener('click', (ev) => {
    const b = ev.target.closest('button'); if (!b) return;
    const id = b.dataset.id;
    if (b.classList.contains('del-teacher')) {
      if (confirm('Delete teacher?')) { DB.teachers = DB.teachers.filter(t => t.id !== id); save(DB); renderTeachers(); renderDashboard(); populateFilters(); }
    } else if (b.classList.contains('edit-teacher')) {
      const t = DB.teachers.find(x => x.id === id); if (!t) return;
      const form = el('div'); form.innerHTML = `
        <div class="form-row"><label>Emp ID</label><input id="_id" value="${t.id}" disabled/></div>
        <div class="form-row"><label>Name</label><input id="_name" value="${t.name}" /></div>
        <div class="form-row"><label>Subject</label><input id="_subject" value="${t.subject || ''}" /></div>
        <div class="form-row"><label>Email</label><input id="_email" value="${t.email || ''}" /></div>
        <div class="form-row"><label>Phone</label><input id="_phone" value="${t.phone || ''}" /></div>
      `;
      openModal('Edit teacher', form, () => {
        t.name = $('#_name', form).value.trim(); t.subject = $('#_subject', form).value.trim(); t.email = $('#_email', form).value.trim(); t.phone = $('#_phone', form).value.trim();
        save(DB); renderTeachers(); renderDashboard(); populateFilters();
      });
    }
  });

  // --- Classes CRUD ---
  function renderClasses() {
    classesTbody.innerHTML = '';
    const q = (classSearch.value || '').trim().toLowerCase();
    const data = DB.classes.filter(c => !q || (c.name + ' ' + (c.room || '') + ' ' + (c.teacher || '')).toLowerCase().includes(q));
    if (data.length === 0) { classesTbody.innerHTML = '<tr><td colspan="5" class="empty">No classes</td></tr>'; return; }
    data.forEach(c => {
      const tr = el('tr');
      tr.innerHTML = `<td>${c.name}</td><td>${c.room || ''}</td><td>${c.teacher || ''}</td><td>${c.schedule || ''}</td>
        <td>
          <button class="action-btn del-class" data-name="${c.name}">Delete</button>
        </td>`;
      classesTbody.appendChild(tr);
    });
  }

  $('#addClassBtn').addEventListener('click', () => {
    const form = el('div'); form.innerHTML = `
      <div class="form-row"><label>Class name</label><input id="_name" /></div>
      <div class="form-row"><label>Room</label><input id="_room" /></div>
      <div class="form-row"><label>Teacher</label><input id="_teacher" /></div>
      <div class="form-row"><label>Schedule</label><input id="_schedule" /></div>
    `;
    openModal('Add class', form, () => {
      const c = { name: $('#_name', form).value.trim(), room: $('#_room', form).value.trim(), teacher: $('#_teacher', form).value.trim(), schedule: $('#_schedule', form).value.trim() };
      if (!c.name) { alert('Name required'); return; }
      if (DB.classes.some(x => x.name === c.name)) { alert('Class already exists'); return; }
      DB.classes.push(c); save(DB); renderClasses(); renderDashboard(); populateFilters();
    });
  });

  classesTbody.addEventListener('click', (ev) => {
    const b = ev.target.closest('button'); if (!b) return;
    if (b.classList.contains('del-class')) {
      const name = b.dataset.name;
      if (confirm('Delete class?')) { DB.classes = DB.classes.filter(x => x.name !== name); save(DB); renderClasses(); renderDashboard(); populateFilters(); }
    }
  });

  // --- Announcements ---
  function renderAnnouncements() {
    announcementsList.innerHTML = '';
    if (!DB.announcements.length) { announcementsList.innerHTML = '<li class="empty">No announcements</li>'; recentAnnouncements.innerHTML = ''; return; }
    DB.announcements.slice().reverse().forEach(a => {
      const li = el('li'); li.innerHTML = `<strong>${a.title}</strong><div style="font-size:13px;color:#666">${a.body}</div>`;
      announcementsList.appendChild(li);
    });
    recentAnnouncements.innerHTML = '';
    DB.announcements.slice().reverse().slice(0, 5).forEach(a => {
      const li = el('li'); li.textContent = a.title; recentAnnouncements.appendChild(li);
    });
  }
  $('#addAnnouncementBtn').addEventListener('click', () => {
    const form = el('div'); form.innerHTML = `<div class="form-row"><label>Title</label><input id="_title" /></div><div class="form-row"><label>Body</label><textarea id="_body"></textarea></div>`;
    openModal('New announcement', form, () => {
      const a = { id: Date.now(), title: $('#_title', form).value.trim(), body: $('#_body', form).value.trim() };
      if (!a.title) { alert('Title required'); return; }
      DB.announcements.push(a); save(DB); renderAnnouncements(); renderDashboard();
    });
  });

  // --- Attendance ---
  function renderAttendance() {
    attendanceTbody.innerHTML = '';
    const cls = attendanceClassFilter.value;
    const dt = attendanceDate.value || new Date().toISOString().slice(0, 10);
    const students = DB.students.filter(s => !cls || s.class === cls);
    if (!students.length) { attendanceTbody.innerHTML = '<tr><td colspan="3" class="empty">No students</td></tr>'; return; }
    const day = (DB.attendance[dt] && DB.attendance[dt][cls]) ? DB.attendance[dt][cls] : {};
    students.forEach(s => {
      const tr = el('tr');
      const status = day[s.roll] || 'absent';
      tr.innerHTML = `<td>${s.roll}</td><td>${s.name}</td><td>
        <select data-roll="${s.roll}" data-class="${cls}" data-date="${dt}">
          <option value="present" ${status === 'present' ? 'selected' : ''}>Present</option>
          <option value="absent" ${status === 'absent' ? 'selected' : ''}>Absent</option>
          <option value="late" ${status === 'late' ? 'selected' : ''}>Late</option>
        </select>
      </td>`;
      attendanceTbody.appendChild(tr);
    });
  }

  $('#markAttendanceBtn').addEventListener('click', () => {
    const cls = attendanceClassFilter.value;
    const dt = attendanceDate.value || new Date().toISOString().slice(0, 10);
    if (!cls) { alert('Select a class'); return; }
    $$('#attendanceTable tbody select').forEach(s => {
      const roll = s.dataset.roll; const val = s.value;
      DB.attendance[dt] = DB.attendance[dt] || {}; DB.attendance[dt][cls] = DB.attendance[dt][cls] || {}; DB.attendance[dt][cls][roll] = val;
    });
    save(DB); alert('Attendance saved'); renderDashboard();
  });

  // --- Dashboard / KPIs ---
  function renderDashboard() {
    kpiStudents.textContent = DB.students.length;
    kpiTeachers.textContent = DB.teachers.length;
    kpiClasses.textContent = DB.classes.length;
    const today = new Date().toISOString().slice(0, 10);
    const day = DB.attendance[today] || {};
    let present = 0, total = 0;
    Object.values(day).forEach(cls => { Object.values(cls).forEach(s => { total++; if (s === 'present') present++; }); });
    kpiAttendance.textContent = total ? Math.round((present / total) * 100) + '%' : '0%';
    // upcoming classes simple
    upcomingClasses.innerHTML = '';
    DB.classes.slice(0, 6).forEach(c => { const li = el('li'); li.textContent = `${c.name} — ${c.schedule || ''} (${c.room || ''})`; upcomingClasses.appendChild(li); });
    renderAnnouncements();
  }

  // --- Filters & search wiring ---
  function populateFilters() {
    const set = new Set(DB.classes.map(c => c.name).filter(Boolean));
    DB.students.forEach(s => s.class && set.add(s.class));
    const arr = Array.from(set).sort();
    studentClassFilter.innerHTML = '<option value="">All classes</option>' + arr.map(a => `<option value="${a}">${a}</option>`).join('');
    attendanceClassFilter.innerHTML = '<option value="">Select class</option>' + arr.map(a => `<option value="${a}">${a}</option>`).join('');
  }

  studentSearch.addEventListener('input', renderStudents);
  studentClassFilter.addEventListener('change', renderStudents);
  teacherSearch.addEventListener('input', renderTeachers);
  classSearch.addEventListener('input', renderClasses);
  attendanceClassFilter.addEventListener('change', renderAttendance);
  attendanceDate.addEventListener('change', renderAttendance);

  // settings
  $('#saveSchoolInfo') && $('#saveSchoolInfo').addEventListener('click', () => {
    DB.school.name = $('#schoolName').value; DB.school.address = $('#schoolAddress').value; save(DB); alert('Saved');
  });

  // --- boot ---
  function renderAll() {
    userName.textContent = DB.currentUser ? DB.currentUser.name : 'Admin';
    if (!DB.currentUser) { showLogin(true); } else { showLogin(false); }
    renderStudents(); renderTeachers(); renderClasses(); renderAnnouncements(); renderDashboard(); populateFilters(); renderAttendance();
    // fill settings
    $('#schoolName') && ($('#schoolName').value = DB.school.name || '');
    $('#schoolAddress') && ($('#schoolAddress').value = DB.school.address || '');
    // default active view: dashboard
    navItems.forEach(n => n.classList.remove('active'));
    const ds = navItems.find(n => n.dataset.view === 'dashboard'); if (ds) ds.classList.add('active');
    views.forEach(v => v.classList.remove('active'));
    $('#view-dashboard') && $('#view-dashboard').classList.add('active');
  }

  document.addEventListener('DOMContentLoaded', renderAll);
})();
