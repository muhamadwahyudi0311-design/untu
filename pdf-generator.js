// UNTU PDF Passport Generator Engine (Client-side jsPDF)

// Robust Base64 Image Loader (converts any PNG/WebP/JPEG to clean JPEG Data URL for jsPDF)
async function loadImageAsBase64(url) {
  if (!url || typeof url !== 'string' || url.trim() === '') return null;

  // Try Image + Canvas conversion first (bypasses format issues)
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'Anonymous';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth || img.width || 800;
        canvas.height = img.naturalHeight || img.height || 600;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
        resolve(dataUrl);
      } catch (e) {
        console.warn('Canvas export notice, using raw fetch fallback:', e);
        fetchRawBase64(url).then(resolve);
      }
    };
    img.onerror = () => {
      fetchRawBase64(url).then(resolve);
    };
    img.src = url;
  });
}

async function fetchRawBase64(url) {
  try {
    let headers = {};
    const client = window.supabaseClient || (typeof supabaseClient !== 'undefined' ? supabaseClient : null);
    if (client) {
      const { data: { session } } = await client.auth.getSession();
      if (session?.access_token) {
        headers['Authorization'] = `Bearer ${session.access_token}`;
      }
    }

    const response = await fetch(url, { headers, mode: 'cors' });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const blob = await response.blob();

    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const rawResult = reader.result;
        // Convert Blob to Image and re-encode to JPEG canvas to prevent jsPDF format errors
        const tempImg = new Image();
        tempImg.onload = () => {
          try {
            const cvs = document.createElement('canvas');
            cvs.width = tempImg.naturalWidth || tempImg.width || 800;
            cvs.height = tempImg.naturalHeight || tempImg.height || 600;
            const ctx = cvs.getContext('2d');
            ctx.fillStyle = '#FFFFFF';
            ctx.fillRect(0, 0, cvs.width, cvs.height);
            ctx.drawImage(tempImg, 0, 0);
            resolve(cvs.toDataURL('image/jpeg', 0.85));
          } catch (err) {
            resolve(rawResult);
          }
        };
        tempImg.onerror = () => resolve(rawResult);
        tempImg.src = rawResult;
      };
      reader.readAsDataURL(blob);
    });
  } catch (err) {
    console.error('fetchRawBase64 error:', err);
    return null;
  }
}

async function generateDentalPassportPDF(options = {}) {
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  });

  const userName = options.name || sessionStorage.getItem('userName') || 'User Profile';
  const userEmail = options.email || sessionStorage.getItem('userEmail') || 'user@untu.app';
  const userRelation = options.relationship || 'Primary Owner';
  const plan = sessionStorage.getItem('plan') || 'free';
  const today = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  const passportId = 'UNTU-DVI-' + Math.floor(100000 + Math.random() * 900000);

  // ---- HEADER ----
  doc.setFillColor(232, 121, 58);
  doc.rect(0, 0, 210, 8, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(24);
  doc.setTextColor(44, 54, 69);
  doc.text('UNTU', 16, 24);

  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(138, 148, 166);
  doc.text('YOUR BIOMETRIC DENTAL PASSPORT', 16, 29);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(232, 121, 58);
  doc.text('OFFICIAL ANTE-MORTEM RECORD', 135, 22);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(100, 100, 100);
  doc.text(`Passport ID: ${passportId}`, 135, 27);
  doc.text(`Issued Date: ${today}`, 135, 31);
  doc.text(`Plan Tier: ${plan.toUpperCase()}`, 135, 35);

  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.5);
  doc.line(16, 39, 194, 39);

  // ---- SECTION 1: SUBJECT DETAILS ----
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(16, 43, 178, 38, 3, 3, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(44, 54, 69);
  doc.text('1. Subject & Identity Metadata', 22, 51);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(80, 90, 105);

  doc.text(`Full Name: ${userName}`, 22, 59);
  doc.text(`Email / Contact: ${userEmail}`, 22, 65);
  doc.text(`Passport Role: ${userRelation}`, 22, 71);

  const ecName = options.emergencyName || sessionStorage.getItem('emergencyName') || 'Emergency Contact';
  const ecContact = options.emergencyContact || sessionStorage.getItem('emergencyContact') || 'Not Configured';
  const ecRelation = options.emergencyRelation || sessionStorage.getItem('emergencyRelation') || 'Primary Contact';

  doc.setFont('helvetica', 'bold');
  doc.setTextColor(44, 54, 69);
  doc.text('Emergency Contact Dispatch:', 110, 51);

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(80, 90, 105);
  doc.text(`Contact Person: ${ecName}`, 110, 59);
  doc.text(`Destination: ${ecContact}`, 110, 65);
  doc.text(`Relationship: ${ecRelation}`, 110, 71);

  // ---- SECTION 2: 5-ANGLE FORENSIC DENTAL PHOTOGRAPHY ----
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(44, 54, 69);
  doc.text('2. Ante-Mortem Dental Photography Vault (5-Angle DVI Standard)', 16, 90);

  // Step A: Try to get photo URLs from options first
  let photoUrls = options.photos || {};

  // Step B: If not provided, fetch from Supabase dental_records
  const client = window.supabaseClient || (typeof supabaseClient !== 'undefined' ? supabaseClient : null);

  if (!photoUrls.front && !photoUrls.left && client) {
    try {
      const { data: { session } } = await client.auth.getSession();
      if (session) {
        let query = client
          .from('dental_records')
          .select('front_url, left_url, right_url, upper_url, lower_url')
          .eq('user_id', session.user.id);

        if (options.memberId) {
          query = query.eq('family_member_id', options.memberId);
        } else {
          query = query.is('family_member_id', null);
        }

        const { data: recs, error } = await query.order('created_at', { ascending: false }).limit(1);

        if (error) console.warn('dental_records query error:', error);

        if (recs && recs.length > 0) {
          photoUrls = {
            front: recs[0].front_url,
            left:  recs[0].left_url,
            right: recs[0].right_url,
            upper: recs[0].upper_url,
            lower: recs[0].lower_url
          };
          console.log('Fetched dental photo URLs for PDF:', photoUrls);
        } else {
          console.warn('No dental_records found for this member.');
        }
      }
    } catch (e) {
      console.warn('PDF photo query error:', e);
    }
  }

  // Step C: Pre-load ALL images concurrently before drawing
  console.log('Loading dental photos for PDF...');
  const [frontB64, leftB64, rightB64, upperB64, lowerB64] = await Promise.all([
    loadImageAsBase64(photoUrls.front),
    loadImageAsBase64(photoUrls.left),
    loadImageAsBase64(photoUrls.right),
    loadImageAsBase64(photoUrls.upper),
    loadImageAsBase64(photoUrls.lower),
  ]);

  console.log('Photos Base64 status:', {
    front: !!frontB64, left: !!leftB64, right: !!rightB64,
    upper: !!upperB64, lower: !!lowerB64
  });

  const angles = [
    { label: 'Front View',       b64: frontB64, x: 16,  y: 96  },
    { label: 'Left View',        b64: leftB64,  x: 78,  y: 96  },
    { label: 'Right View',       b64: rightB64, x: 140, y: 96  },
    { label: 'Upper Arch View',  b64: upperB64, x: 47,  y: 154 },
    { label: 'Lower Arch View',  b64: lowerB64, x: 110, y: 154 }
  ];

  for (const a of angles) {
    doc.setDrawColor(200, 205, 215);
    doc.roundedRect(a.x, a.y, 54, 45, 2, 2, 'D');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(44, 54, 69);
    doc.text(a.label, a.x + 2, a.y + 5);

    if (a.b64) {
      try {
        // Detect format dynamically to avoid jsPDF image format mismatch
        let imgFmt = 'JPEG';
        if (typeof a.b64 === 'string' && a.b64.startsWith('data:image/png')) imgFmt = 'PNG';
        
        doc.addImage(a.b64, imgFmt, a.x + 2, a.y + 7, 50, 36);
      } catch (err) {
        console.warn('addImage error:', err);
        doc.setFont('helvetica', 'italic');
        doc.setFontSize(7);
        doc.setTextColor(150, 150, 150);
        doc.text('[Photo Render Notice]', a.x + 6, a.y + 24);
      }
    } else {
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(7);
      doc.setTextColor(150, 150, 150);
      doc.text('[Pending Photo Upload]', a.x + 6, a.y + 24);
    }
  }

  // ---- SECTION 3: FOOTER ----
  doc.setDrawColor(226, 232, 240);
  doc.line(16, 212, 194, 212);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(100, 110, 125);
  doc.text('FORENSIC NOTICE & DISASTER VICTIM IDENTIFICATION (DVI) PROTOCOL', 16, 218);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(130, 140, 155);
  const disclaimer = 'This document contains standardized ante-mortem dental biometric photographs collected for disaster victim identification, emergency personal verification, and identity backup. Photos adhere to DVI 5-angle protocols. Access is strictly granted to the registered subject and designated emergency contacts. Managed securely via UNTU Vault System.';
  doc.text(disclaimer, 16, 223, { maxWidth: 178 });

  doc.setFillColor(44, 54, 69);
  doc.rect(0, 285, 210, 12, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(255, 255, 255);
  doc.text('UNTU Vault - Biometric Identity Security', 16, 292);

  return doc;
}
