import React, { useState, useRef, useEffect } from 'react';

// ==================== RP2016GM M12292025 M2BOT ====================
// CLEANER INFO DESIGN | ICONS CLOSER TO VALUES
// MINI SUB-ICONS FOR SPECIFIC FIELDS
// Build: REP | 2025 CRRG Compliant

// ==================== FIELD-SPECIFIC INFO FOR PITs ====================
const PIT_FIELD_INFO = {
  'B': { // QCSA - Child Support Agency
    code: 'B', name: 'QCSA', fullName: 'Child Support Agency',
    crrg: 'CRRG 2-6, 9-1 to 9-4',
    fields: {
      PTC: { value: 'O (Open)', required: true, note: 'Must be Open portfolio' },
      ATC: { value: '50 (Family Support) or 93 (Child Support)', required: true },
      DAO: { value: 'Date case initiated with state agency', required: false },
      HCOLA: { value: 'Zero fill', required: true, note: 'Always zero' },
      TD: { value: '001', required: true, note: 'Constant of 001' },
      SMPA: { value: 'Monthly debt obligation of obligor', required: false },
      ACBal: { value: 'Total outstanding. Must equal at minimum one SMPA.', required: false },
      APD: { value: 'Total amount in arrears', required: false },
      ASC: { 
        value: 'Able to Age: 11, 13, 62, 71, 78, 80, 82-84, 93, DA\nUnable to Age: 11, 13, 62, 93, DA', 
        required: true,
        details: [
          { code: '11', desc: 'Open/current. Child NOT yet at age of majority.' },
          { code: '13', desc: 'Satisfied. Child HAS reached majority. PRC required.' },
          { code: '62', desc: 'Satisfied, was collection. Child HAS reached majority.' },
          { code: '71-84', desc: 'Delinquency stages. REQUIRES SCC=CS.' },
          { code: '93', desc: 'In collections. REQUIRES SCC=CS.' },
          { code: 'DA', desc: 'Case withdrawn by courts. Account DELETED.' }
        ]
      },
      DOFD: { 
        value: 'Activity Date - each month begins new obligation', 
        required: true, 
        critical: true,
        note: 'MUST FREEZE when child reaches age of majority/emancipation or statute of limitations reached.'
      },
      SCC: { 
        value: 'CS (required with ASC 71-84, 93)', 
        required: 'conditional',
        note: 'Overlays DOFD monthly. Report until child reaches majority. Other: AM, B, AC, AI, O, S, V, AW'
      },
      CCC: { value: 'XB, XC, XH, XR', required: false },
      ECOAC: { value: '1 (Individual)', required: true, note: 'ALWAYS Individual on ALL records' },
      CII: { value: 'T and U ONLY', required: false, note: 'Bankruptcy codes NOT applicable' }
    }
  },
  'O': null, // Copy from B
  'D': { // QDBCA - Debt Buyer/Collection Agency
    code: 'D', name: 'QDBCA', fullName: 'Debt Buyer/Collection Agency',
    crrg: 'CRRG 2-8, 4-39',
    fields: {
      PTC: { value: 'O (Open)', required: true },
      ATC: { value: '48, 77, or 0C', required: true },
      K1: { value: 'REQUIRED - Original Creditor Name + Classification', required: true, critical: true, note: 'FDCPA §809(a)' },
      DOFD: { value: 'From original creditor. RE-AGING IS ILLEGAL.', required: true, critical: true, note: 'FCRA §623(a)(5)' },
      ASC: { value: '62, 93, DA, DF', required: true }
    }
  },
  'R': null, // Copy from D
  'F': { // QML - Mortgage Lender
    code: 'F', name: 'QML', fullName: 'Mortgage Lender',
    crrg: 'CRRG 2-10 & 2-11, 4-21',
    fields: {
      PTC: { value: 'C, I, or M', required: true },
      ATC: { value: 'Mortgage: 08, 19, 25, 26, 5A, 5B, 6B, 2C\nOther: 04, 05, 17, 89, 6D', required: true },
      ATD: { value: 'REQUIRED for mortgage servicing transfers', required: true, critical: true, note: 'Per RESPA' },
      ASC: { value: 'Mortgage-specific: 65, 88, 89, 94', required: false }
    }
  },
  'T': null, // Copy from F
};

// Copy similar entries
PIT_FIELD_INFO['O'] = { ...PIT_FIELD_INFO['B'], code: 'O', name: 'XCSA' };
PIT_FIELD_INFO['R'] = { ...PIT_FIELD_INFO['D'], code: 'R', name: 'XDBCA' };
PIT_FIELD_INFO['T'] = { ...PIT_FIELD_INFO['F'], code: 'T', name: 'XML' };

// ==================== META OPTIONS ====================
const META_OPTIONS = [
  { v: '_CLEAR', l: 'Clear Selection', icon: '⬚' },
  { v: '_MANUAL', l: 'Manually Enter Value', icon: '✏️' },
  { v: '_NO_T', l: 'Does NOT Report To TransUnion', icon: '🚫' },
  { v: '_NO_X', l: 'Does NOT Report To Experian', icon: '🚫' },
  { v: '_NO_Q', l: 'Does NOT Report To Equifax', icon: '🚫' },
  { v: '_NO_TEE', l: 'Does NOT Report similarly across TEE', icon: '⚠️' },
];

// ==================== FIELD DEFINITIONS ====================
const FIELD_DEFS = {
  pit: { label: 'PIT', full: 'Primary Industry Type', required: true },
  ptc: { label: 'PTC', full: 'Portfolio Type Code', required: true },
  atc: { label: 'ATC', full: 'Account Type Code', required: true },
  asc: { label: 'ASC', full: 'Account Status Code', required: true },
  prc: { label: 'PRC', full: 'Payment Rating Code', required: false },
  ecoac: { label: 'ECOAC', full: 'ECOA Code', required: false },
  scc: { label: 'SCC', full: 'Special Comment Code', required: false },
  cii: { label: 'CII', full: 'Consumer Information Indicator', required: false },
  dofd: { label: 'DOFD', full: 'Date of First Delinquency', required: false },
  k1: { label: 'K1', full: 'K1 Original Creditor Segment', required: false },
};

// ==================== CODE DATA ====================
const PIT_DATA = [
  { v: 'A', n: 'QBSLCU', f: 'Banking/S&L/Credit Union' },
  { v: 'B', n: 'QCSA', f: 'Child Support Agency', hasInfo: true },
  { v: 'C', n: 'QCCnRC', f: 'Credit Card & Related' },
  { v: 'D', n: 'QDBCA', f: 'Debt Buyer/Collection Agency', k1: true, hasInfo: true },
  { v: 'E', n: 'QLFC', f: 'Loan/Finance Company' },
  { v: 'F', n: 'QML', f: 'Mortgage Lender', hasInfo: true },
  { v: 'G', n: 'QPOSA', f: 'Point of Sale Account' },
  { v: 'H', n: 'QRRR', f: 'Rental/Rent Reporting' },
  { v: 'I', n: 'QRAse', f: 'Retail/Apparel/Service' },
  { v: 'J', n: 'QSFC', f: 'Sales Finance Company' },
  { v: 'K', n: 'QSLRFL', f: 'Student Loan - Federal' },
  { v: 'L', n: 'QSLRPL', f: 'Student Loan - Private' },
  { v: 'M', n: 'QUC', f: 'Utility Company' },
  { v: 'N', n: 'XBSL', f: 'Bank/Savings & Loan' },
  { v: 'O', n: 'XCSA', f: 'Child Support Agency', hasInfo: true },
  { v: 'P', n: 'XCCI', f: 'Credit Card Issuer' },
  { v: 'Q', n: 'XCU', f: 'Credit Union' },
  { v: 'R', n: 'XDBCA', f: 'Debt Buyer/Collection Agency', k1: true, hasInfo: true },
  { v: 'S', n: 'XLF', f: 'Loan/Finance Company' },
  { v: 'T', n: 'XML', f: 'Mortgage Lender', hasInfo: true },
  { v: 'V', n: 'XGOVA', f: 'Government Agency' },
  { v: 'W', n: 'XRC', f: 'Rental Company' },
  { v: 'X', n: 'XRS', f: 'Retail/Service' },
  { v: 'Y', n: 'XSF', f: 'Sales Finance' },
  { v: 'Z', n: 'XSLL', f: 'Student Loan Lender' },
  { v: '1', n: 'XUTL', f: 'Utility' },
  { v: '2', n: 'OAFC', f: 'Auto Finance Company' },
  { v: '3', n: 'OINS', f: 'Insurance Premium Finance' },
  { v: '4', n: 'OMHC', f: 'Medical/Healthcare' },
  { v: '5', n: 'OSMA', f: 'Securities/Margin Account' },
  { v: '6', n: 'OOTH', f: 'Other/Household' },
  { v: '7', n: 'OIDTF', f: 'Identity Theft/Fraud' },
  { v: 'U', n: 'UPIT', f: 'Unknown/Unreported/Undetermined' },
];

const PTC_DATA = [
  { v: 'C', n: 'Line of Credit' },
  { v: 'I', n: 'Installment' },
  { v: 'M', n: 'Mortgage' },
  { v: 'O', n: 'Open' },
  { v: 'R', n: 'Revolving' },
  { v: 'U', n: 'Unknown/Unreported/Undetermined' },
];

const ATC_DATA = [
  { v: '00', n: 'Auto Loan' },
  { v: '01', n: 'Unsecured Loan' },
  { v: '02', n: 'Secured Loan' },
  { v: '03', n: 'Partially Secured' },
  { v: '04', n: 'Home Improvement' },
  { v: '05', n: 'FHA Home Improvement' },
  { v: '06', n: 'Installment Sales Contract' },
  { v: '07', n: 'Charge Account' },
  { v: '08', n: 'Real Estate - Unknown', atd: true },
  { v: '10', n: 'Business Loan' },
  { v: '11', n: 'Recreational Merchandise' },
  { v: '12', n: 'Education Loan' },
  { v: '13', n: 'Lease' },
  { v: '15', n: 'Personal Line of Credit' },
  { v: '17', n: 'Manufactured Housing' },
  { v: '18', n: 'Credit Card' },
  { v: '19', n: 'FHA Real Estate Mortgage', atd: true },
  { v: '20', n: 'Note Loan' },
  { v: '22', n: 'OBSOLETE', obs: true },
  { v: '23', n: 'OBSOLETE', obs: true },
  { v: '25', n: 'VA Real Estate Mortgage', atd: true },
  { v: '26', n: 'Conventional Mortgage', atd: true },
  { v: '29', n: 'Rental Agreement' },
  { v: '37', n: 'Combined Credit Plan' },
  { v: '43', n: 'Debit Card w/ Credit Line' },
  { v: '47', n: 'Credit Line Secured' },
  { v: '48', n: 'Collection Account', k1: true },
  { v: '50', n: 'Family Support' },
  { v: '65', n: 'Gov Unsecured Guarantee' },
  { v: '66', n: 'Gov Secured Guarantee' },
  { v: '67', n: 'Gov Unsecured Direct' },
  { v: '68', n: 'Gov Secured Direct' },
  { v: '69', n: 'Government Grant' },
  { v: '70', n: 'Government Overpayment' },
  { v: '71', n: 'Government Fine' },
  { v: '72', n: 'Government Fee' },
  { v: '73', n: 'Government Advance' },
  { v: '74', n: 'Government Misc' },
  { v: '75', n: 'Government Benefit' },
  { v: '77', n: 'Returned Check', k1: true },
  { v: '89', n: 'HELOC' },
  { v: '90', n: 'Medical Debt' },
  { v: '91', n: 'Debt Consolidation' },
  { v: '92', n: 'Utility Company' },
  { v: '93', n: 'Child Support' },
  { v: '95', n: 'Attorney Fees' },
  { v: '0A', n: 'Time Share Loan' },
  { v: '2A', n: 'Secured Credit Card' },
  { v: '3A', n: 'Auto Lease' },
  { v: '5A', n: 'Real Estate Junior Lien', atd: true },
  { v: '6A', n: 'Commercial Installment' },
  { v: '7A', n: 'Commercial LOC' },
  { v: '8A', n: 'Business Credit Card' },
  { v: '9A', n: 'Secured Home Improvement' },
  { v: '5B', n: 'Second Mortgage', atd: true },
  { v: '6B', n: 'Commercial Mortgage', atd: true },
  { v: '7B', n: 'Agricultural Loan' },
  { v: '8B', n: 'Overdraft Protection' },
  { v: '9B', n: 'Business Line' },
  { v: '0C', n: 'Debt Buyer Account', k1: true },
  { v: '1C', n: 'OBSOLETE', obs: true },
  { v: '2C', n: 'USDA Real Estate Mortgage', atd: true },
  { v: '4D', n: 'Telecommunications' },
  { v: '6D', n: 'Home Equity Installment' },
  { v: '0F', n: 'Construction Loan' },
  { v: '0G', n: 'Flexible Spending CC' },
  { v: 'UK', n: 'Unknown' },
];

const ASC_DATA = [
  { v: '11', n: 'Current', pns: 'P' },
  { v: '13', n: 'Paid/Closed Zero Balance', pns: 'P' },
  { v: '61', n: 'Paid - Was Vol Surrender', pns: 'N' },
  { v: '62', n: 'Paid - Was Collection', pns: 'N' },
  { v: '63', n: 'Paid - Was Repo', pns: 'N' },
  { v: '64', n: 'Paid - Was Charge-off', pns: 'N' },
  { v: '65', n: 'Paid - Was Foreclosure', pns: 'N' },
  { v: '71', n: '30-59 Days Late', pns: 'N' },
  { v: '78', n: '60-89 Days Late', pns: 'N' },
  { v: '80', n: '90-119 Days Late', pns: 'N' },
  { v: '82', n: '120-149 Days Late', pns: 'N' },
  { v: '83', n: '150-179 Days Late', pns: 'N' },
  { v: '84', n: '180+ Days Late', pns: 'N' },
  { v: '88', n: 'Gov Claim Filed', pns: 'N' },
  { v: '89', n: 'Deed in Lieu', pns: 'N' },
  { v: '93', n: 'Collection Account', pns: 'N' },
  { v: '94', n: 'Foreclosure Started', pns: 'N' },
  { v: '95', n: 'Voluntary Surrender', pns: 'N' },
  { v: '96', n: 'Repossession', pns: 'N' },
  { v: '97', n: 'Charge-off', pns: 'N' },
  { v: 'DA', n: 'Delete - Consumer Challenge', pns: null },
  { v: 'DF', n: 'Delete - Fraud', pns: null },
  { v: 'UK', n: 'Unknown', pns: null },
];

const PRC_DATA = [
  { v: '0', n: 'Current' }, { v: '1', n: '30-59 Late' }, { v: '2', n: '60-89 Late' },
  { v: '3', n: '90-119 Late' }, { v: '4', n: '120-149 Late' }, { v: '5', n: '150-179 Late' },
  { v: '6', n: '180+ Late' }, { v: 'B', n: 'No Payment History' }, { v: 'D', n: 'No Data' },
  { v: 'E', n: 'Zero Bal/Current' }, { v: 'G', n: 'Collection' }, { v: 'K', n: 'Charge-off' },
  { v: 'L', n: 'Foreclosure' }, { v: 'U', n: 'Unknown' },
];

const ECOA_DATA = [
  { v: '1', n: 'Individual' }, { v: '2', n: 'Joint' }, { v: '3', n: 'Auth User' },
  { v: '5', n: 'Co-maker' }, { v: '7', n: 'Maker' }, { v: 'T', n: 'Terminated' },
  { v: 'X', n: 'Deceased' }, { v: 'Z', n: 'Delete' }, { v: 'U', n: 'Unknown' },
];

const SCC_DATA = [
  { v: 'AC', n: 'Account Acquired' }, { v: 'AI', n: 'Special Payment Arrangement' },
  { v: 'AM', n: 'Forbearance' }, { v: 'AW', n: 'Other' },
  { v: 'B', n: 'Consumer Challenge' }, { v: 'CH', n: 'Placed for Collection' },
  { v: 'CS', n: 'Child Support Delinq' }, { v: 'M', n: 'Closed by Consumer' },
  { v: 'O', n: 'Transferred' }, { v: 'S', n: 'Special Handling' }, { v: 'V', n: 'Other' },
  { v: 'U', n: 'Unknown' },
];

const CII_DATA = [
  { v: 'A', n: 'Petition Ch7' }, { v: 'D', n: 'Petition Ch13' }, { v: 'E', n: 'Discharged Ch7' },
  { v: 'H', n: 'Discharged Ch13' }, { v: 'Q', n: 'ID Theft' }, { v: 'R', n: 'Active Military' },
  { v: 'T', n: 'Cannot Locate' }, { v: 'U', n: 'Located' },
];

// ==================== PATHWAY VALIDITY MAPS ====================
// PIT -> Valid PTCs
const PIT_PTC_MAP = {
  'A': ['C','I'], 'B': ['O'], 'C': ['O','R'], 'D': ['O'], 'E': ['C','I'],
  'F': ['C','I','M'], 'G': ['C','I'], 'H': ['O'], 'I': ['I','R'], 'J': ['I','R'],
  'K': ['I','O'], 'L': ['C','I'], 'M': ['I','O'],
  'N': ['C','I','M','O','R'], 'O': ['O'], 'P': ['O','R'], 'Q': ['C','I','M','O','R'],
  'R': ['O'], 'S': ['C','I','M'], 'T': ['C','I','M'], 'V': ['I','O'], 'W': ['O'],
  'X': ['I','R'], 'Y': ['I','R'], 'Z': ['C','I'], '1': ['I','O'],
  '2': ['I','R'], '3': ['I','O','R'], '4': ['C','I','O','R'], '5': ['C','I','O'],
  '6': ['I','R'], '7': ['C','I','M','O','R'], 'U': ['C','I','M','O','R','U']
};

// PTC -> Valid ATCs
const PTC_ATC_MAP = {
  'C': ['15','43','47','89','7A','9B'],
  'I': ['00','01','02','03','04','05','06','10','11','12','13','17','20','29','65','66','67','68','69','70','71','72','73','74','75','90','91','95','0A','3A','6A','9A','7B','6D','0F'],
  'M': ['08','19','25','26','0A','5A','5B','6B','2C'],
  'O': ['12','18','29','37','43','48','50','65','66','67','68','69','70','71','72','73','74','75','77','90','92','93','2A','8A','8B','0C','4D'],
  'R': ['07','18','37','43','47','2A','8A','0G'],
  'U': ['00','01','02','03','04','05','06','07','08','10','11','12','13','15','17','18','19','20','25','26','29','37','43','47','48','50','65','66','67','68','69','70','71','72','73','74','75','77','89','90','91','92','93','95','0A','2A','3A','5A','6A','7A','8A','9A','5B','6B','7B','8B','9B','0C','2C','4D','6D','0F','0G','UK']
};

// ==================== VIABILITY CHECK FUNCTION ====================
const isViable = (field, value, acct) => {
  const getPrimary = (arr) => (Array.isArray(arr) ? arr.filter(v => v && !v.startsWith('_'))[0] : null) || null;
  
  const selectedPIT = getPrimary(acct?.pit || []);
  const selectedPTC = getPrimary(acct?.ptc || []);

  if (field === 'pit') return true; // PIT is always viable
  
  if (field === 'ptc') {
    if (!selectedPIT) return true; // No PIT selected, all PTCs viable
    const validPTCs = PIT_PTC_MAP[selectedPIT] || [];
    return validPTCs.includes(value) || value === 'U';
  }
  
  if (field === 'atc') {
    if (!selectedPTC) return true; // No PTC selected, all ATCs viable
    const validATCs = PTC_ATC_MAP[selectedPTC] || PTC_ATC_MAP['U'];
    const atcData = ATC_DATA.find(a => a.v === value);
    if (atcData?.obs) return false; // Obsolete is never viable
    return validATCs.includes(value) || value === 'UK';
  }
  
  return true; // Other fields always viable
};

// ==================== MINI FIELD INFO POPUP ====================
const MiniFieldPopup = ({ fieldKey, info, onClose }) => {
  if (!info) return null;
  
  return (
    <div className="fixed inset-0 z-[600] flex items-center justify-center bg-black/60 p-4" onClick={onClose}>
      <div className="bg-slate-800 border border-cyan-500 rounded-xl shadow-xl max-w-md w-full p-4" onClick={e => e.stopPropagation()}>
        <div className="flex justify-between items-center mb-3">
          <div className="text-cyan-400 font-bold text-lg">{fieldKey}</div>
          <button onClick={onClose} className="text-gray-400 hover:text-white text-xl">&times;</button>
        </div>
        <div className="text-white mb-2">{info.value}</div>
        {info.required && <div className="text-xs text-red-400 mb-1">⚠️ REQUIRED</div>}
        {info.critical && <div className="text-xs text-yellow-400 mb-1">⚡ CRITICAL</div>}
        {info.note && <div className="text-sm text-gray-400 mt-2 p-2 bg-slate-700 rounded">{info.note}</div>}
        {info.details && (
          <div className="mt-3 space-y-1 text-sm">
            {info.details.map((d, i) => (
              <div key={i} className="border-l-2 border-cyan-500 pl-2">
                <span className="text-cyan-400 font-mono">{d.code}:</span>
                <span className="text-gray-300 ml-1">{d.desc}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

// ==================== MAIN INFO MODAL (CLEANER) ====================
const InfoModal = ({ item, field, onClose }) => {
  const [activeField, setActiveField] = useState(null);
  
  const info = field === 'pit' ? PIT_FIELD_INFO[item.v] : null;
  
  // Field icon mappings
  const fieldIcons = {
    PTC: '📁', ATC: '📋', DAO: '📅', HCOLA: '💰', TD: '⏱️', SMPA: '💵',
    ACBal: '💳', APD: '⚠️', ASC: '📊', DOFD: '🔥', SCC: '📝', CCC: '✅',
    ECOAC: '👤', CII: '🏷️', K1: '🔗', ATD: '📅'
  };

  return (
    <div className="fixed inset-0 z-[500] flex items-center justify-center bg-black/70 p-4" onClick={onClose}>
      <div className="bg-slate-900 border-2 border-emerald-500 rounded-2xl shadow-2xl max-w-2xl w-full max-h-[80vh] overflow-hidden" onClick={e => e.stopPropagation()}>
        {/* Header */}
        <div className="bg-gradient-to-r from-emerald-800 to-cyan-800 px-5 py-4 flex justify-between items-center">
          <div>
            <div className="text-xl font-bold text-white">{item.v} - {item.n}</div>
            <div className="text-emerald-200 text-sm">{info?.fullName || item.f}</div>
          </div>
          <button onClick={onClose} className="text-white/70 hover:text-white text-3xl leading-none">&times;</button>
        </div>

        {/* Content */}
        <div className="p-5 overflow-y-auto max-h-[calc(80vh-80px)]">
          {info ? (
            <>
              {/* CRRG Reference */}
              <div className="mb-4 px-3 py-2 bg-emerald-900/40 rounded-lg text-emerald-300 text-sm">
                📖 {info.crrg}
              </div>

              {/* MINI FIELD ICONS - Click for specific info */}
              <div className="mb-4">
                <div className="text-gray-400 text-sm mb-2">Click a field for specific requirements:</div>
                <div className="flex flex-wrap gap-2">
                  {Object.keys(info.fields).map(fk => {
                    const fInfo = info.fields[fk];
                    return (
                      <button
                        key={fk}
                        onClick={() => setActiveField(fk)}
                        className={`px-2 py-1 rounded text-xs font-medium transition flex items-center gap-1
                          ${fInfo.critical ? 'bg-yellow-900/50 text-yellow-300 border border-yellow-600' :
                            fInfo.required === true ? 'bg-red-900/50 text-red-300 border border-red-600' :
                            'bg-slate-700 text-gray-300 border border-slate-600'}
                          hover:brightness-125`}
                      >
                        <span>{fieldIcons[fk] || '📄'}</span>
                        <span>{fk}</span>
                        {fInfo.required === true && <span className="text-red-400">*</span>}
                        {fInfo.critical && <span className="text-yellow-400">!</span>}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Quick Summary Table */}
              <div className="bg-slate-800 rounded-xl overflow-hidden">
                <table className="w-full text-sm">
                  <thead className="bg-slate-700">
                    <tr>
                      <th className="px-3 py-2 text-left text-gray-400 w-20">Field</th>
                      <th className="px-3 py-2 text-left text-gray-400">Value</th>
                      <th className="px-3 py-2 text-center text-gray-400 w-16">Req</th>
                    </tr>
                  </thead>
                  <tbody>
                    {Object.entries(info.fields).map(([fk, fv]) => (
                      <tr key={fk} className="border-t border-slate-700 hover:bg-slate-750 cursor-pointer" onClick={() => setActiveField(fk)}>
                        <td className="px-3 py-2 text-cyan-400 font-medium">{fk}</td>
                        <td className="px-3 py-2 text-white whitespace-pre-wrap">{fv.value.split('\n')[0]}</td>
                        <td className="px-3 py-2 text-center">
                          {fv.critical && <span className="text-yellow-400" title="Critical">⚡</span>}
                          {fv.required === true && <span className="text-red-400" title="Required">*</span>}
                          {fv.required === 'conditional' && <span className="text-orange-400" title="Conditional">?</span>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mini Field Popup */}
              {activeField && (
                <MiniFieldPopup 
                  fieldKey={activeField} 
                  info={info.fields[activeField]} 
                  onClose={() => setActiveField(null)} 
                />
              )}
            </>
          ) : (
            <div className="text-center py-8">
              <div className="text-4xl mb-3">📖</div>
              <div className="text-white text-lg font-bold">{item.v} - {item.n}</div>
              <div className="text-gray-400">{item.f}</div>
              <div className="text-emerald-400 mt-3 text-sm">See 2025 CRRG for requirements</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// ==================== SIMPLE TOOLTIP ====================
const Tip = ({ text, children }) => {
  const [show, setShow] = useState(false);
  return (
    <span className="relative inline-block" onMouseEnter={() => setShow(true)} onMouseLeave={() => setShow(false)}>
      {children}
      {show && text && (
        <div className="absolute z-[700] bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 bg-slate-800 border border-emerald-500 rounded text-xs text-white whitespace-nowrap shadow-lg">
          {text}
        </div>
      )}
    </span>
  );
};

// ==================== MULTI-SELECT DROPDOWN ====================
const MultiSelect = ({ values, onChange, field, options, acct }) => {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [manualMode, setManualMode] = useState(false);
  const [manualValue, setManualValue] = useState('');
  const [infoItem, setInfoItem] = useState(null);
  const ref = useRef(null);
  const def = FIELD_DEFS[field];

  const selectedValues = Array.isArray(values) ? values : (values ? [values] : []);

  useEffect(() => {
    const handle = (e) => { if (ref.current && !ref.current.contains(e.target)) { setOpen(false); setManualMode(false); } };
    if (open) document.addEventListener('mousedown', handle);
    return () => document.removeEventListener('mousedown', handle);
  }, [open]);

  const filtered = search ? options.filter(o => `${o.v} ${o.n} ${o.f || ''}`.toLowerCase().includes(search.toLowerCase())) : options;

  const toggleValue = (v) => {
    if (v === '_CLEAR') { onChange([]); return; }
    if (v === '_MANUAL') { setManualMode(true); return; }
    const newValues = selectedValues.includes(v) ? selectedValues.filter(x => x !== v) : [...selectedValues, v];
    onChange(newValues);
  };

  const handleManualSubmit = () => {
    if (manualValue.trim()) onChange([...selectedValues, manualValue.trim()]);
    setManualMode(false);
    setManualValue('');
  };

  const getDisplayText = () => {
    if (selectedValues.length === 0) return 'Select...';
    const items = selectedValues.slice(0, 3).map(v => {
      if (v.startsWith('_')) return '...';
      return options.find(o => o.v === v)?.v || v;
    });
    return items.join(', ') + (selectedValues.length > 3 ? ` +${selectedValues.length - 3}` : '');
  };

  return (
    <div className="relative" ref={ref}>
      {/* Label */}
      <label className="block text-sm font-semibold text-gray-300 mb-1.5">
        {def?.label}
        {def?.required && <span className="text-red-400 ml-1">*</span>}
        <span className="text-gray-500 font-normal ml-2 text-xs">({def?.full})</span>
      </label>

      {/* Select Button */}
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className={`w-full text-left px-4 py-3 rounded-lg border-2 transition-all ${selectedValues.length > 0 ? 'border-emerald-500 bg-slate-800' : 'border-slate-600 bg-slate-900'} hover:border-emerald-400`}
      >
        <span className={selectedValues.length > 0 ? 'text-white' : 'text-gray-500'}>{getDisplayText()}</span>
        <span className="float-right text-gray-400">▼</span>
      </button>

      {/* Dropdown */}
      {open && (
        <div className="absolute z-[100] w-full mt-1 bg-slate-900 border-2 border-emerald-500 rounded-xl shadow-2xl overflow-hidden">
          {/* Search */}
          <div className="p-2 bg-slate-800 border-b border-slate-700">
            <input
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="🔍 Search..."
              className="w-full bg-slate-900 border border-slate-600 rounded px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
              autoFocus
            />
          </div>

          {/* Manual Entry */}
          {manualMode && (
            <div className="p-2 bg-cyan-900/30 border-b border-cyan-700">
              <div className="flex gap-2">
                <input type="text" value={manualValue} onChange={e => setManualValue(e.target.value)} onKeyPress={e => e.key === 'Enter' && handleManualSubmit()} className="flex-1 bg-slate-900 border border-cyan-500 rounded px-3 py-2 text-sm" placeholder="Enter value..." autoFocus />
                <button onClick={handleManualSubmit} className="px-3 py-2 bg-cyan-600 text-white rounded text-sm">Add</button>
              </div>
            </div>
          )}

          <div className="max-h-72 overflow-y-auto">
            {/* META OPTIONS */}
            <div className="border-b border-slate-600">
              <div className="px-3 py-1.5 text-xs text-gray-500 bg-slate-800">OPTIONS</div>
              {META_OPTIONS.map(m => (
                <div key={m.v} onClick={() => toggleValue(m.v)} className="px-3 py-2 cursor-pointer hover:bg-slate-800 flex items-center text-gray-400 text-sm">
                  <input type="checkbox" checked={selectedValues.includes(m.v)} readOnly className="mr-2 w-4 h-4" />
                  <span className="mr-2">{m.icon}</span>
                  <span>{m.l}</span>
                </div>
              ))}
            </div>

            {/* ALL VALUES */}
            <div className="px-3 py-1.5 text-xs text-emerald-400 bg-slate-800">ALL {def?.label} CODES ({filtered.length})</div>

            {filtered.map(item => {
              const isObs = item.obs;
              const viable = isViable(field, item.v, acct);
              const rowColor = isObs ? 'text-red-500 line-through' : (!viable ? 'text-red-500' : 'text-emerald-400');
              const hasFullInfo = field === 'pit' && PIT_FIELD_INFO[item.v];

              return (
                <div key={item.v} className={`px-3 py-2.5 cursor-pointer hover:bg-slate-800 flex items-center text-sm ${rowColor}`}>
                  <input type="checkbox" checked={selectedValues.includes(item.v)} onChange={() => toggleValue(item.v)} className="mr-2 w-4 h-4 accent-emerald-500" />
                  <span className="font-mono font-bold w-8" onClick={() => toggleValue(item.v)}>{item.v}</span>
                  <span className="mx-1.5">-</span>
                  <span onClick={() => toggleValue(item.v)}>{item.n}</span>
                  
                  {/* INFO ICONS - Closer to name */}
                  <div className="flex gap-1 ml-2">
                    {item.k1 && (
                      <Tip text="K1 Required">
                        <button onClick={(e) => { e.stopPropagation(); setInfoItem(item); }} className="px-1.5 py-0.5 bg-purple-900/60 text-purple-300 text-xs rounded hover:bg-purple-800">K1</button>
                      </Tip>
                    )}
                    {item.atd && (
                      <Tip text="ATD Required">
                        <button onClick={(e) => { e.stopPropagation(); setInfoItem(item); }} className="px-1.5 py-0.5 bg-cyan-900/60 text-cyan-300 text-xs rounded hover:bg-cyan-800">ATD</button>
                      </Tip>
                    )}
                    {item.obs && (
                      <Tip text="OBSOLETE - Do Not Use">
                        <span className="px-1.5 py-0.5 bg-red-900/60 text-red-300 text-xs rounded">OBS</span>
                      </Tip>
                    )}
                    {hasFullInfo && (
                      <Tip text="Click for field requirements">
                        <button onClick={(e) => { e.stopPropagation(); setInfoItem(item); }} className="px-1.5 py-0.5 bg-blue-900/60 text-blue-300 text-xs rounded hover:bg-blue-800">ℹ</button>
                      </Tip>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Footer */}
          <div className="px-3 py-2 bg-slate-800 border-t border-slate-700 text-xs flex justify-between">
            <span className="text-gray-400">{selectedValues.filter(v => !v.startsWith('_')).length} selected</span>
            {selectedValues.length > 0 && <button onClick={() => onChange([])} className="text-red-400 hover:text-red-300">Clear</button>}
          </div>
        </div>
      )}

      {/* Info Modal */}
      {infoItem && <InfoModal item={infoItem} field={field} onClose={() => setInfoItem(null)} />}
    </div>
  );
};

// ==================== TEXT INPUT ====================
const TextInput = ({ value, onChange, field }) => {
  const def = FIELD_DEFS[field];
  return (
    <div>
      <label className="block text-sm font-semibold text-gray-300 mb-1.5">
        {def?.label}
        <span className="text-gray-500 font-normal ml-2 text-xs">({def?.full})</span>
      </label>
      <input
        type="text"
        value={value || ''}
        onChange={e => onChange(e.target.value)}
        placeholder={`Enter ${def?.label}...`}
        className="w-full bg-slate-900 border-2 border-slate-600 rounded-lg px-4 py-3 focus:border-emerald-500 focus:outline-none"
      />
    </div>
  );
};

// ==================== ANALYZE PANEL ====================
const AnalyzePanel = ({ acct }) => {
  const [showResults, setShowResults] = useState(false);
  
  const getPrimary = (arr) => (Array.isArray(arr) ? arr.filter(v => v && !v.startsWith('_'))[0] : null) || null;
  
  const selectedPIT = getPrimary(acct?.pit || []);
  const selectedPTC = getPrimary(acct?.ptc || []);
  const selectedATC = getPrimary(acct?.atc || []);
  const selectedASC = getPrimary(acct?.asc || []);

  const runAnalysis = () => {
    setShowResults(true);
  };

  const errors = [];
  const warnings = [];
  const successes = [];

  // Check PIT->PTC validity
  if (selectedPIT && selectedPTC) {
    const validPTCs = PIT_PTC_MAP[selectedPIT] || [];
    if (!validPTCs.includes(selectedPTC) && selectedPTC !== 'U') {
      const pitData = PIT_DATA.find(p => p.v === selectedPIT);
      const ptcData = PTC_DATA.find(p => p.v === selectedPTC);
      errors.push({
        type: 'PIT→PTC',
        msg: `PTC "${selectedPTC}" (${ptcData?.n}) is INVALID for PIT "${selectedPIT}" (${pitData?.n})`,
        detail: `Valid PTCs for ${pitData?.n}: ${validPTCs.join(', ')}`
      });
    } else {
      successes.push(`PIT "${selectedPIT}" → PTC "${selectedPTC}" ✓`);
    }
  }

  // Check PTC->ATC validity
  if (selectedPTC && selectedATC) {
    const validATCs = PTC_ATC_MAP[selectedPTC] || PTC_ATC_MAP['U'];
    const atcData = ATC_DATA.find(a => a.v === selectedATC);
    if (atcData?.obs) {
      errors.push({
        type: 'ATC',
        msg: `ATC "${selectedATC}" is OBSOLETE and should NOT be used`,
        detail: 'Per CRRG guidelines, obsolete codes must not be reported'
      });
    } else if (!validATCs.includes(selectedATC) && selectedATC !== 'UK') {
      const ptcData = PTC_DATA.find(p => p.v === selectedPTC);
      errors.push({
        type: 'PTC→ATC',
        msg: `ATC "${selectedATC}" (${atcData?.n}) is INVALID for PTC "${selectedPTC}" (${ptcData?.n})`,
        detail: `This combination violates Metro 2 format rules`
      });
    } else {
      successes.push(`PTC "${selectedPTC}" → ATC "${selectedATC}" ✓`);
    }
  }

  // Check K1 requirements
  const pitData = PIT_DATA.find(p => p.v === selectedPIT);
  const atcData = ATC_DATA.find(a => a.v === selectedATC);
  if ((pitData?.k1 || atcData?.k1) && !acct.k1) {
    warnings.push({
      type: 'K1',
      msg: 'K1 Segment REQUIRED for this account type',
      detail: 'Debt buyer/collection accounts must include original creditor information per FDCPA §809(a)'
    });
  }

  // Check for missing required fields
  if (!selectedPIT) warnings.push({ type: 'PIT', msg: 'No PIT selected', detail: 'Primary Industry Type is required' });
  if (!selectedPTC) warnings.push({ type: 'PTC', msg: 'No PTC selected', detail: 'Portfolio Type Code is required' });
  if (!selectedATC) warnings.push({ type: 'ATC', msg: 'No ATC selected', detail: 'Account Type Code is required' });
  if (!selectedASC) warnings.push({ type: 'ASC', msg: 'No ASC selected', detail: 'Account Status Code is required' });

  const hasContent = selectedPIT || selectedPTC || selectedATC || selectedASC;

  return (
    <div className="mt-4">
      <button
        onClick={runAnalysis}
        disabled={!hasContent}
        className={`w-full py-3 rounded-xl font-bold text-lg transition ${
          hasContent 
            ? 'bg-gradient-to-r from-emerald-600 to-cyan-600 text-white hover:from-emerald-500 hover:to-cyan-500 shadow-lg' 
            : 'bg-slate-700 text-gray-500 cursor-not-allowed'
        }`}
      >
        🔍 ANALYZE NOW
      </button>

      {showResults && hasContent && (
        <div className="mt-4 space-y-3">
          {/* ERRORS */}
          {errors.length > 0 && (
            <div className="bg-red-900/30 border-2 border-red-500 rounded-xl p-4">
              <div className="text-red-400 font-bold text-lg mb-2">❌ PATHWAY ERRORS ({errors.length})</div>
              {errors.map((e, i) => (
                <div key={i} className="mb-2 last:mb-0">
                  <div className="text-red-300 font-semibold">[{e.type}] {e.msg}</div>
                  <div className="text-red-200/70 text-sm ml-4">{e.detail}</div>
                </div>
              ))}
            </div>
          )}

          {/* WARNINGS */}
          {warnings.length > 0 && (
            <div className="bg-yellow-900/30 border-2 border-yellow-500 rounded-xl p-4">
              <div className="text-yellow-400 font-bold text-lg mb-2">⚠️ WARNINGS ({warnings.length})</div>
              {warnings.map((w, i) => (
                <div key={i} className="mb-2 last:mb-0">
                  <div className="text-yellow-300 font-semibold">[{w.type}] {w.msg}</div>
                  <div className="text-yellow-200/70 text-sm ml-4">{w.detail}</div>
                </div>
              ))}
            </div>
          )}

          {/* SUCCESS */}
          {errors.length === 0 && warnings.length === 0 && (
            <div className="bg-emerald-900/30 border-2 border-emerald-500 rounded-xl p-4">
              <div className="text-emerald-400 font-bold text-lg mb-2">✅ PATHWAY VALID</div>
              <div className="text-emerald-300">All selected values form a valid Metro 2 pathway!</div>
              {successes.map((s, i) => (
                <div key={i} className="text-emerald-200/70 text-sm">{s}</div>
              ))}
            </div>
          )}

          {/* VALID COMBINATIONS */}
          {successes.length > 0 && errors.length > 0 && (
            <div className="bg-slate-800 border border-slate-600 rounded-xl p-3">
              <div className="text-gray-400 text-sm mb-1">Valid combinations:</div>
              {successes.map((s, i) => (
                <div key={i} className="text-emerald-400 text-sm">{s}</div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

// ==================== PATHWAY DISPLAY ====================
const PathwayDisplay = ({ acct }) => {
  const getFirst = (arr) => (Array.isArray(arr) ? arr.filter(v => v && !v.startsWith('_'))[0] : null);
  
  const pitVal = getFirst(acct.pit);
  const ptcVal = getFirst(acct.ptc);
  const atcVal = getFirst(acct.atc);
  const ascVal = getFirst(acct.asc);

  const pit = PIT_DATA.find(p => p.v === pitVal);
  const ptc = PTC_DATA.find(p => p.v === ptcVal);
  const atc = ATC_DATA.find(a => a.v === atcVal);
  const asc = ASC_DATA.find(a => a.v === ascVal);

  const elements = [
    pitVal && { label: 'PIT', code: pitVal, name: pit?.n },
    ptcVal && { label: 'PTC', code: ptcVal, name: ptc?.n },
    atcVal && { label: 'ATC', code: atcVal, name: atc?.n, obs: atc?.obs },
    ascVal && { label: 'ASC', code: ascVal, name: asc?.n },
  ].filter(Boolean);

  if (elements.length === 0) {
    return <div className="text-center py-10 text-gray-500"><div className="text-3xl mb-2">🎯</div>Select values to see pathway</div>;
  }

  const pns = asc?.pns;
  const k1Req = pit?.k1 || atc?.k1;

  return (
    <div className="bg-slate-800/50 rounded-xl p-5 border border-slate-700">
      <div className="flex items-center gap-2 mb-4 flex-wrap">
        <span className="text-lg font-bold text-white">🔗 Pathway</span>
        {pns && <span className={`px-2 py-0.5 rounded text-xs font-bold ${pns === 'P' ? 'bg-emerald-900 text-emerald-300' : 'bg-red-900 text-red-300'}`}>{pns === 'P' ? '✓ POS' : '✗ NEG'}</span>}
        {k1Req && <span className="px-2 py-0.5 rounded text-xs font-bold bg-purple-900 text-purple-300">K1 REQ</span>}
      </div>

      <div className="flex items-center justify-center gap-3 flex-wrap">
        {elements.map((el, i) => (
          <React.Fragment key={el.label}>
            <div className={`px-4 py-3 rounded-lg border-2 text-center min-w-20 ${el.obs ? 'border-red-500 bg-red-900/30' : 'border-emerald-500 bg-emerald-900/30'}`}>
              <div className="text-xs text-gray-400">{el.label}</div>
              <div className="text-2xl font-bold">{el.code}</div>
              <div className="text-xs text-gray-300">{el.name}</div>
            </div>
            {i < elements.length - 1 && <div className="text-2xl text-emerald-500">→</div>}
          </React.Fragment>
        ))}
      </div>
    </div>
  );
};

// ==================== MAIN APP ====================
export default function RP2016GMM2BOT() {
  const [tab, setTab] = useState('analysis');
  const [accounts, setAccounts] = useState([{
    id: 0, fields: ['pit', 'ptc', 'atc', 'asc', 'prc', 'ecoac'],
    pit: [], ptc: [], atc: [], asc: [], prc: [], ecoac: [], scc: [], cii: [], dofd: '', k1: ''
  }]);
  const [chatInput, setChatInput] = useState('');
  const [chatHistory, setChatHistory] = useState([]);

  const updateAccount = (idx, field, value) => setAccounts(prev => prev.map((a, i) => i === idx ? { ...a, [field]: value } : a));
  const addField = (idx, field) => setAccounts(prev => prev.map((a, i) => i === idx ? { ...a, fields: [...a.fields, field] } : a));
  const removeField = (idx, field) => {
    if (FIELD_DEFS[field]?.required) return;
    setAccounts(prev => prev.map((a, i) => i === idx ? { ...a, fields: a.fields.filter(f => f !== field), [field]: Array.isArray(a[field]) ? [] : '' } : a));
  };
  const addAccount = () => setAccounts(prev => [...prev, { id: prev.length, fields: ['pit', 'ptc', 'atc', 'asc', 'prc', 'ecoac'], pit: [], ptc: [], atc: [], asc: [], prc: [], ecoac: [], scc: [], cii: [], dofd: '', k1: '' }]);
  const removeAccount = (idx) => { if (accounts.length > 1) setAccounts(prev => prev.filter((_, i) => i !== idx)); };
  const resetAll = () => setAccounts([{ id: 0, fields: ['pit', 'ptc', 'atc', 'asc', 'prc', 'ecoac'], pit: [], ptc: [], atc: [], asc: [], prc: [], ecoac: [], scc: [], cii: [], dofd: '', k1: '' }]);

  const selectFieldMap = { pit: PIT_DATA, ptc: PTC_DATA, atc: ATC_DATA, asc: ASC_DATA, prc: PRC_DATA, ecoac: ECOA_DATA, scc: SCC_DATA, cii: CII_DATA };
  const textFields = ['dofd', 'k1'];
  const allFields = [...Object.keys(selectFieldMap), ...textFields];

  const handleChat = () => {
    if (!chatInput.trim()) return;
    setChatHistory(p => [...p, { type: 'user', text: chatInput }]);
    setChatHistory(p => [...p, { type: 'bot', text: `Thanks for asking about "${chatInput}". M2BOT is ready to help with Metro 2 compliance!` }]);
    setChatInput('');
  };

  const tabs = [
    { id: 'analysis', icon: '🎯', label: 'Analysis' },
    { id: 'ask', icon: '💬', label: 'Ask M2BOT' },
    { id: 'verbiage', icon: '📄', label: 'Verbiage' },
    { id: 'reference', icon: '📖', label: 'Reference' },
  ];

  return (
    <div className="min-h-screen bg-slate-950 text-gray-100">
      {/* HEADER */}
      <header className="sticky top-0 z-50 bg-slate-900 border-b border-slate-800 shadow-lg">
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-emerald-400 to-cyan-500 flex items-center justify-center font-black text-slate-900">M2</div>
            <div>
              <div className="text-lg font-bold text-emerald-400">RP2016GM M12292025 M2BOT</div>
              <div className="text-xs text-gray-500">Clean Design | Mini Icons | REP</div>
            </div>
          </div>
          
          {/* TABS */}
          <div className="flex gap-1">
            {tabs.map(t => (
              <button key={t.id} onClick={() => setTab(t.id)} className={`px-3 py-1.5 rounded-lg font-medium transition text-sm ${tab === t.id ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-gray-400 hover:bg-slate-700'}`}>
                {t.icon} <span className="hidden sm:inline">{t.label}</span>
              </button>
            ))}
          </div>
          
          <button onClick={resetAll} className="px-2 py-1.5 bg-slate-800 text-yellow-400 rounded-lg hover:bg-slate-700 text-sm">🔄</button>
        </div>
      </header>

      {/* MAIN */}
      <main className="max-w-5xl mx-auto px-4 py-6 pb-20">
        
        {/* ANALYSIS */}
        {tab === 'analysis' && (
          <div className="space-y-5">
            <div className="flex justify-between items-center">
              <h1 className="text-xl font-bold text-emerald-400">🎯 Analysis</h1>
              <button onClick={addAccount} className="px-4 py-2 bg-emerald-600 text-white rounded-lg text-sm font-medium hover:bg-emerald-500">+ Account</button>
            </div>

            {accounts.map((acct, idx) => (
              <div key={acct.id} className="bg-slate-900 rounded-xl border border-slate-800 overflow-hidden">
                <div className="bg-slate-800 px-4 py-2 flex justify-between items-center">
                  <span className="font-semibold text-cyan-400">Account #{idx + 1}</span>
                  {accounts.length > 1 && <button onClick={() => removeAccount(idx)} className="text-red-400 hover:text-red-300 text-sm">✕</button>}
                </div>

                <div className="p-4 space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {acct.fields.map(f => (
                      <div key={f} className="relative">
                        {!FIELD_DEFS[f]?.required && <button onClick={() => removeField(idx, f)} className="absolute -top-1 -right-1 z-10 w-5 h-5 bg-red-600 text-white rounded-full text-xs hover:bg-red-500 flex items-center justify-center">✕</button>}
                        {selectFieldMap[f] ? <MultiSelect values={acct[f]} onChange={v => updateAccount(idx, f, v)} field={f} options={selectFieldMap[f]} acct={acct} /> : <TextInput value={acct[f]} onChange={v => updateAccount(idx, f, v)} field={f} />}
                      </div>
                    ))}
                  </div>

                  <div className="relative inline-block group">
                    <button className="px-3 py-1.5 bg-slate-800 text-cyan-400 border border-cyan-700 rounded-lg text-sm hover:bg-slate-700">+ Factor</button>
                    <div className="absolute left-0 top-full mt-1 bg-slate-800 border border-slate-700 rounded-lg shadow-xl hidden group-hover:block z-40 w-56 max-h-48 overflow-y-auto">
                      {allFields.filter(f => !acct.fields.includes(f)).map(f => (
                        <div key={f} onClick={() => addField(idx, f)} className="px-3 py-2 hover:bg-slate-700 cursor-pointer text-sm">
                          <span className="text-emerald-400 font-medium">{FIELD_DEFS[f]?.label}</span>
                          <span className="text-gray-500 ml-1">- {FIELD_DEFS[f]?.full}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* ANALYZE NOW BUTTON & VALIDATION */}
                  <AnalyzePanel acct={acct} />

                  <PathwayDisplay acct={acct} />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* ASK M2BOT */}
        {tab === 'ask' && (
          <div className="h-[calc(100vh-180px)] flex flex-col">
            <h1 className="text-xl font-bold text-emerald-400 mb-3">💬 Ask M2BOT</h1>
            <div className="flex-1 bg-slate-900 rounded-xl p-4 overflow-y-auto space-y-3">
              {chatHistory.length === 0 && (
                <div className="text-center py-10 text-gray-500">
                  <div className="text-5xl mb-3">🤖</div>
                  <div className="text-lg font-bold text-emerald-400">Ask Me Anything!</div>
                  <div className="text-sm">Metro 2, FCRA, FDCPA, Collections...</div>
                </div>
              )}
              {chatHistory.map((msg, i) => (
                <div key={i} className={`flex ${msg.type === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[80%] rounded-xl px-4 py-2 text-sm ${msg.type === 'user' ? 'bg-emerald-900/50' : 'bg-slate-800'}`}>{msg.text}</div>
                </div>
              ))}
            </div>
            <div className="mt-3 flex gap-2">
              <input type="text" value={chatInput} onChange={e => setChatInput(e.target.value)} onKeyPress={e => e.key === 'Enter' && handleChat()} placeholder="Ask about Metro 2..." className="flex-1 bg-slate-800 border border-slate-600 rounded-xl px-4 py-2 focus:border-emerald-500 focus:outline-none" />
              <button onClick={handleChat} className="px-5 py-2 bg-emerald-600 text-white font-bold rounded-xl hover:bg-emerald-500">Send</button>
            </div>
          </div>
        )}

        {/* VERBIAGE */}
        {tab === 'verbiage' && (
          <div className="space-y-4">
            <h1 className="text-xl font-bold text-emerald-400">📄 Verbiage Generator</h1>
            <div className="grid sm:grid-cols-2 gap-3">
              {['Challenge for Accuracy', 'Certifiable Evidence Request', 'Notice of Contest', 'Method of Verification', 'CFPB Complaint'].map(t => (
                <div key={t} className="p-4 bg-slate-900 rounded-xl border border-slate-800 hover:border-emerald-500 cursor-pointer">
                  <div className="font-semibold text-emerald-400">{t}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* REFERENCE */}
        {tab === 'reference' && (
          <div className="space-y-4">
            <h1 className="text-xl font-bold text-emerald-400">📖 Reference</h1>
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="bg-slate-900 rounded-xl p-3 border border-slate-800">
                <h2 className="font-bold mb-2 text-cyan-400">33 PITs</h2>
                <div className="space-y-1 max-h-56 overflow-y-auto text-sm">
                  {PIT_DATA.map(p => (
                    <div key={p.v} className="px-2 py-1 rounded bg-emerald-900/20 text-emerald-300 flex justify-between">
                      <span><span className="font-mono font-bold">{p.v}</span> - {p.n}</span>
                      {p.hasInfo && <span className="text-blue-400">ℹ</span>}
                    </div>
                  ))}
                </div>
              </div>
              <div className="bg-slate-900 rounded-xl p-3 border border-slate-800">
                <h2 className="font-bold mb-2 text-cyan-400">23 ASCs</h2>
                <div className="space-y-1 max-h-56 overflow-y-auto text-sm">
                  {ASC_DATA.map(a => (
                    <div key={a.v} className={`px-2 py-1 rounded ${a.pns === 'P' ? 'bg-emerald-900/20 text-emerald-300' : a.pns === 'N' ? 'bg-red-900/20 text-red-300' : 'bg-cyan-900/20 text-cyan-300'}`}>
                      <span className="font-mono font-bold">{a.v}</span> - {a.n}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* FOOTER */}
      <footer className="fixed bottom-0 left-0 right-0 bg-slate-900 border-t border-slate-800 py-2 text-center text-xs text-gray-500">
        RP2016GM M12292025 M2BOT • 33 PITs • 6 PTCs • 70 ATCs • 23 ASCs • Clean Design • Mini Field Icons • REP
      </footer>
    </div>
  );
}
