"""Routes for loading and resetting synthetic demo data."""

from datetime import datetime, timezone

from fastapi import APIRouter
from pydantic import BaseModel

from app.doctor_store import _DOCTORS_STORE
from app.routes.followups import _STATUS_OVERRIDES
from app.routes.patients import _PATIENTS_STORE, _format_patient_memory
from app.routes.visits import _VISITS_STORE, _format_visit_memory
from app.schemas.doctor import DoctorRecord
from app.schemas.patient import PatientRecord
from app.schemas.visit import VisitRecord
from app.services.db_service import db_clear_all, db_seed_all
from app.services.hindsight_service import HindsightService

router = APIRouter(prefix="/demo", tags=["Demo"])

DEMO_PATIENT_IDS = {"P001", "P002", "P003", "P004", "P005", "P006"}

# Fictional clinicians. Registration numbers use a SYN- prefix and emails the reserved .example domain.
_DEMO_DOCTORS = [
    ("D001", "Dr. Nandini Iyer", "Internal Medicine", "General Medicine OPD", "MBBS, MD (General Medicine)",
     "SYN-REG-41027", "+91 90000 01001", "nandini.iyer@continuityplus.example", "OPD Monday to Saturday, mornings."),
    ("D002", "Dr. Arjun Mehta", "Endocrinology", "Diabetes & Thyroid Clinic", "MBBS, MD, DM (Endocrinology)",
     "SYN-REG-52318", "+91 90000 01002", "arjun.mehta@continuityplus.example", "Diabetes clinic Tuesday and Thursday."),
    ("D003", "Dr. Farah Siddiqui", "Pulmonology", "Respiratory Medicine", "MBBS, MD (Pulmonary Medicine)",
     "SYN-REG-38846", "+91 90000 01003", "farah.siddiqui@continuityplus.example", "Runs the asthma and spirometry clinic."),
    ("D004", "Dr. Kiran Bhat", "Neurology", "Neurology OPD", "MBBS, MD, DM (Neurology)",
     "SYN-REG-47190", "+91 90000 01004", "kiran.bhat@continuityplus.example", "Headache clinic on Wednesdays."),
    ("D005", "Dr. Rahul Menon", "Orthopaedics", "Orthopaedics & Joint Care", "MBBS, MS (Orthopaedics)",
     "SYN-REG-60552", "+91 90000 01005", "rahul.menon@continuityplus.example", "Knee and joint clinic."),
]


def _build_demo_doctors() -> list[DoctorRecord]:
    now = datetime.now(timezone.utc)
    fields = ("doctor_id", "full_name", "specialty", "department", "qualifications",
              "registration_number", "phone", "email", "notes")
    return [DoctorRecord(**dict(zip(fields, row)), created_at=now) for row in _DEMO_DOCTORS]


# Each demo patient's attending doctor: the clinician who sees them for their main condition.
_DEMO_ATTENDING = {"P001": "D001", "P002": "D004", "P003": "D001", "P004": "D003", "P005": "D005", "P006": "D002"}


def _build_demo_patients() -> list[PatientRecord]:
    names = {row[0]: row[1] for row in _DEMO_DOCTORS}
    return [
        patient.model_copy(update={
            "attending_doctor_id": _DEMO_ATTENDING[patient.patient_id],
            "attending_doctor_name": names[_DEMO_ATTENDING[patient.patient_id]],
        })
        for patient in _demo_patient_profiles()
    ]


def _demo_patient_profiles() -> list[PatientRecord]:
    now = datetime.now(timezone.utc)
    return [
        PatientRecord(
            patient_id="P001",
            full_name="Ramesh Kumar (Synthetic)",
            date_of_birth="1961-03-14",
            sex="Male",
            allergies=[],
            medications=["metformin 500mg"],
            conditions=["Type 2 diabetes"],
            phone="+91 98765 43210",
            notes="Diagnosed with Type 2 diabetes 2 years ago. Daughter Priya is primary caregiver.",
            created_at=now,
        ),
        PatientRecord(
            patient_id="P002",
            full_name="Anita Sharma (Synthetic)",
            date_of_birth="1985-07-22",
            sex="Female",
            allergies=["penicillin"],
            medications=["ibuprofen 400mg PRN"],
            conditions=["Chronic migraine"],
            phone="+91 87654 32109",
            notes="Reports migraines since age 20. Triggered by stress and irregular sleep.",
            created_at=now,
        ),
        PatientRecord(
            patient_id="P003",
            full_name="Vikram Patel (Synthetic)",
            date_of_birth="1973-11-05",
            sex="Male",
            allergies=["sulfa drugs"],
            medications=["amlodipine 5mg", "atorvastatin 20mg"],
            conditions=["Hypertension", "Hyperlipidemia"],
            phone="+91 76543 21098",
            notes="Family history of cardiovascular disease. Father had MI at age 58.",
            created_at=now,
        ),
        PatientRecord(
            patient_id="P004",
            full_name="Lakshmi Devi (Synthetic)",
            date_of_birth="1990-01-30",
            sex="Female",
            allergies=["aspirin"],
            medications=["salbutamol inhaler PRN"],
            conditions=["Asthma"],
            phone="+91 65432 10987",
            notes="Mild persistent asthma. Works in a textile factory with dust exposure.",
            created_at=now,
        ),
        PatientRecord(
            patient_id="P005",
            full_name="Suresh Reddy (Synthetic)",
            date_of_birth="1955-09-18",
            sex="Male",
            allergies=[],
            medications=[],
            conditions=["Osteoarthritis"],
            phone="+91 54321 09876",
            notes="New patient. Referred by Dr. Rao for knee pain management.",
            created_at=now,
        ),
        PatientRecord(
            patient_id="P006",
            full_name="Meera Joshi (Synthetic)",
            date_of_birth="1978-04-12",
            sex="Female",
            allergies=[],
            medications=["levothyroxine 50mcg"],
            conditions=["Hypothyroidism"],
            phone="+91 43210 98765",
            notes="Diagnosed 1 year ago. TSH levels stabilizing on current dose.",
            created_at=now,
        ),
    ]


def _build_demo_visits() -> list[VisitRecord]:
    now = datetime.now(timezone.utc)
    return [
        # --- P001: Ramesh Kumar — 3 visits showing diabetes progression ---
        VisitRecord(
            visit_id="vis_demo_001a",
            patient_id="P001",
            doctor_id="D001",
            doctor_name="Dr. Nandini Iyer",
            visit_date="2026-10-15",
            visit_type="follow-up",
            chief_complaint="Elevated blood sugar",
            subjective_notes="Patient reports fatigue and increased thirst over last 2 weeks. Started metformin 3 months ago. Reports occasional stomach discomfort after taking medication.",
            objective_notes="BP 130/82. Fasting glucose 185 mg/dL. Weight 78kg.",
            medications_reviewed=["metformin 500mg"],
            allergies_reviewed=[],
            labs_or_tests=["fasting glucose", "HbA1c ordered"],
            documented_plan="Continue metformin. Dietary counseling provided. Recheck HbA1c in 4 weeks.",
            missing_information=["HbA1c result pending"],
            recorded_at=now,
        ),
        VisitRecord(
            visit_id="vis_demo_001b",
            patient_id="P001",
            doctor_id="D001",
            doctor_name="Dr. Nandini Iyer",
            visit_date="2026-11-12",
            visit_type="follow-up",
            chief_complaint="Continued stomach discomfort with metformin",
            subjective_notes="Patient reports persistent stomach discomfort after metformin. Daughter Priya expresses concern about father's dietary habits — eating sweets at family gatherings. Family concerns: Priya asked about dietary plan for festivals.",
            objective_notes="BP 128/80. Weight 77kg. Abdomen soft, non-tender.",
            medications_reviewed=["metformin 500mg"],
            allergies_reviewed=[],
            labs_or_tests=["HbA1c 7.8%"],
            documented_plan="Discussed switching to extended-release metformin to reduce GI side effects. Dietary changes discussed with patient and daughter.",
            missing_information=["HbA1c recheck in 3 months still pending"],
            recorded_at=now,
        ),
        VisitRecord(
            visit_id="vis_demo_001c",
            patient_id="P001",
            doctor_id="D002",
            doctor_name="Dr. Arjun Mehta",
            visit_date="2026-12-10",
            visit_type="follow-up",
            chief_complaint="Diabetes management review",
            subjective_notes="Stomach discomfort improved after switching to extended-release metformin. Reports better dietary adherence. Daughter confirms reduced sweet intake.",
            objective_notes="BP 126/78. Fasting glucose 152 mg/dL. Weight 76kg.",
            medications_reviewed=["metformin ER 500mg"],
            allergies_reviewed=[],
            labs_or_tests=["fasting glucose"],
            documented_plan="Continue current regimen. Schedule HbA1c recheck for January. Reinforce dietary plan.",
            missing_information=["HbA1c recheck scheduled for January — result pending"],
            recorded_at=now,
        ),
        # --- P002: Anita Sharma — recurring headaches ---
        VisitRecord(
            visit_id="vis_demo_002a",
            patient_id="P002",
            doctor_id="D004",
            doctor_name="Dr. Kiran Bhat",
            visit_date="2026-09-20",
            visit_type="follow-up",
            chief_complaint="Severe migraine episode",
            subjective_notes="Reports 3 migraine episodes in the past month, each lasting 6-8 hours. Current ibuprofen provides partial relief. Triggered by work stress and poor sleep.",
            objective_notes="Neurological exam normal. No focal deficits.",
            medications_reviewed=["ibuprofen 400mg PRN"],
            allergies_reviewed=["penicillin"],
            labs_or_tests=[],
            documented_plan="Consider prophylactic therapy if frequency continues. Sleep hygiene counseling provided. Headache diary recommended.",
            missing_information=["headache diary not yet submitted"],
            recorded_at=now,
        ),
        VisitRecord(
            visit_id="vis_demo_002b",
            patient_id="P002",
            doctor_id="D004",
            doctor_name="Dr. Kiran Bhat",
            visit_date="2026-11-05",
            visit_type="follow-up",
            chief_complaint="Recurring migraines — frequency unchanged",
            subjective_notes="Patient kept headache diary — 4 episodes in October. Sleep still irregular due to work schedule. Ibuprofen less effective for recent episodes.",
            objective_notes="BP 118/74. Neurological exam unremarkable.",
            medications_reviewed=["ibuprofen 400mg PRN"],
            allergies_reviewed=["penicillin"],
            labs_or_tests=["CBC ordered", "thyroid panel ordered"],
            documented_plan="Start propranolol 20mg daily for migraine prophylaxis. Continue headache diary. Follow up in 6 weeks.",
            missing_information=["CBC result pending", "thyroid panel result pending"],
            recorded_at=now,
        ),
        # --- P003: Vikram Patel — pending follow-ups ---
        VisitRecord(
            visit_id="vis_demo_003a",
            patient_id="P003",
            doctor_id="D001",
            doctor_name="Dr. Nandini Iyer",
            visit_date="2026-10-01",
            visit_type="follow-up",
            chief_complaint="Blood pressure review",
            subjective_notes="Reports compliance with amlodipine. Occasional dizziness in the morning. No chest pain or shortness of breath.",
            objective_notes="BP 148/92. HR 76. Weight 85kg.",
            medications_reviewed=["amlodipine 5mg", "atorvastatin 20mg"],
            allergies_reviewed=["sulfa drugs"],
            labs_or_tests=["lipid panel ordered", "serum creatinine ordered"],
            documented_plan="Increase amlodipine to 10mg. Lifestyle modifications reinforced — reduce salt intake, increase walking. Cardiology referral if BP uncontrolled at next visit.",
            missing_information=["lipid panel result pending", "serum creatinine result pending", "cardiology referral not yet scheduled"],
            recorded_at=now,
        ),
        VisitRecord(
            visit_id="vis_demo_003b",
            patient_id="P003",
            doctor_id="D001",
            doctor_name="Dr. Nandini Iyer",
            visit_date="2026-11-28",
            visit_type="follow-up",
            chief_complaint="Follow-up after medication adjustment",
            subjective_notes="Dizziness resolved after first week on higher dose. Reports walking 20 minutes daily. Reduced salt intake per instructions.",
            objective_notes="BP 136/86. HR 72. Weight 84kg.",
            medications_reviewed=["amlodipine 10mg", "atorvastatin 20mg"],
            allergies_reviewed=["sulfa drugs"],
            labs_or_tests=["lipid panel: LDL 142, HDL 45, TG 180"],
            documented_plan="BP improving but not at target. Continue current dose. Discuss cardiology referral at next visit if BP remains above 130/80. Consider increasing atorvastatin.",
            missing_information=["serum creatinine result still not received", "cardiology referral still pending"],
            recorded_at=now,
        ),
        # --- P004: Lakshmi Devi — incomplete documentation ---
        VisitRecord(
            visit_id="vis_demo_004a",
            patient_id="P004",
            doctor_id="D003",
            doctor_name="Dr. Farah Siddiqui",
            visit_date="2026-10-18",
            visit_type="urgent",
            chief_complaint="Acute asthma exacerbation",
            subjective_notes="Increased wheezing and breathlessness for 2 days. Using inhaler 4-5 times daily. Reports dust exposure at workplace increased recently.",
            objective_notes="SpO2 94%. Bilateral wheezing on auscultation. RR 22.",
            medications_reviewed=["salbutamol inhaler PRN"],
            allergies_reviewed=["aspirin"],
            labs_or_tests=["peak flow: 280 L/min (predicted 420)"],
            documented_plan="Nebulization administered in clinic. Add inhaled corticosteroid (budesonide). Workplace accommodation letter to be provided.",
            missing_information=["workplace accommodation letter not yet issued", "follow-up spirometry not scheduled"],
            recorded_at=now,
        ),
        VisitRecord(
            visit_id="vis_demo_004b",
            patient_id="P004",
            doctor_id="D003",
            doctor_name="Dr. Farah Siddiqui",
            visit_date="2026-11-22",
            visit_type="follow-up",
            chief_complaint="Asthma follow-up",
            subjective_notes="Symptoms improved with inhaled corticosteroid. Using rescue inhaler 1-2 times per week now. Employer moved her to a less dusty section.",
            objective_notes=None,
            medications_reviewed=["salbutamol inhaler PRN", "budesonide inhaler"],
            allergies_reviewed=["aspirin"],
            labs_or_tests=[],
            documented_plan="Continue current regimen. Schedule spirometry for next visit.",
            missing_information=["objective notes not documented for this visit", "spirometry not yet scheduled"],
            recorded_at=now,
        ),
        # --- P005: Suresh Reddy — single intake visit ---
        VisitRecord(
            visit_id="vis_demo_005a",
            patient_id="P005",
            doctor_id="D005",
            doctor_name="Dr. Rahul Menon",
            visit_date="2026-12-05",
            visit_type="intake",
            chief_complaint="Bilateral knee pain",
            subjective_notes="Progressive knee pain for 6 months, worse with stairs and prolonged standing. Morning stiffness lasting 15-20 minutes. No history of knee injury. Previously managing with over-the-counter paracetamol.",
            objective_notes="Bilateral knee crepitus. Mild effusion right knee. ROM slightly reduced. Gait antalgic.",
            medications_reviewed=[],
            allergies_reviewed=[],
            labs_or_tests=["knee X-ray ordered"],
            documented_plan="Start paracetamol 500mg TDS. Physiotherapy referral. Await X-ray results before considering further management.",
            missing_information=["knee X-ray result pending", "physiotherapy appointment not yet confirmed"],
            recorded_at=now,
        ),
        # --- P006: Meera Joshi — resolved follow-ups ---
        VisitRecord(
            visit_id="vis_demo_006a",
            patient_id="P006",
            doctor_id="D002",
            doctor_name="Dr. Arjun Mehta",
            visit_date="2026-09-10",
            visit_type="follow-up",
            chief_complaint="Thyroid function review",
            subjective_notes="Reports improved energy levels since starting levothyroxine. No palpitations or weight changes. Taking medication on empty stomach as advised.",
            objective_notes="BP 120/76. HR 68. No thyroid enlargement.",
            medications_reviewed=["levothyroxine 50mcg"],
            allergies_reviewed=[],
            labs_or_tests=["TSH 5.2 mIU/L (previously 12.4)"],
            documented_plan="TSH improving but not yet at target. Continue current dose. Recheck TSH in 8 weeks.",
            missing_information=["TSH recheck in 8 weeks pending"],
            recorded_at=now,
        ),
        VisitRecord(
            visit_id="vis_demo_006b",
            patient_id="P006",
            doctor_id="D002",
            doctor_name="Dr. Arjun Mehta",
            visit_date="2026-11-08",
            visit_type="follow-up",
            chief_complaint="TSH recheck results",
            subjective_notes="Feeling well. Energy levels normal. No new symptoms.",
            objective_notes="BP 118/74. HR 70. Weight stable at 62kg.",
            medications_reviewed=["levothyroxine 50mcg"],
            allergies_reviewed=[],
            labs_or_tests=["TSH 3.1 mIU/L (target 0.5-4.5)"],
            documented_plan="TSH now within target range. Continue levothyroxine 50mcg. Next routine thyroid check in 6 months.",
            missing_information=[],
            recorded_at=now,
        ),
    ]


class DemoLoadResponse(BaseModel):
    message: str
    patients_loaded: int
    visits_loaded: int
    doctors_loaded: int = 0
    hindsight_retained: bool


class DemoResetResponse(BaseModel):
    message: str


def seed_demo_session() -> None:
    """Add any missing demo doctors, patients and visits to the session store. Never writes to Hindsight.

    Runs at startup so every backend instance (including short-lived serverless ones) has the demo
    data. Records already in the session, such as an edited demo profile, are left untouched.
    """
    for doctor in _build_demo_doctors():
        _DOCTORS_STORE.setdefault(doctor.doctor_id, doctor)
    for patient in _build_demo_patients():
        _PATIENTS_STORE.setdefault(patient.patient_id, patient)
    existing_visit_ids = {v.visit_id for visits in _VISITS_STORE.values() for v in visits}
    for visit in _build_demo_visits():
        if visit.visit_id not in existing_visit_ids:
            _VISITS_STORE.setdefault(visit.patient_id, []).append(visit)


@router.post("/load", response_model=DemoLoadResponse)
async def load_demo_data() -> DemoLoadResponse:
    """Restore demo data in the session and (re)save it to Hindsight.

    Safe to repeat: saves replace the previous copy of each record instead of duplicating it.
    """
    seed_demo_session()
    patients = [_PATIENTS_STORE[pid] for pid in sorted(DEMO_PATIENT_IDS)]
    visits = [v for pid in sorted(DEMO_PATIENT_IDS) for v in _VISITS_STORE.get(pid, []) if v.visit_id.startswith("vis_demo_")]

    hindsight_ok = True
    try:
        async with HindsightService() as hindsight:
            for p in patients:
                await hindsight.retain_patient_record(
                    patient_id=p.patient_id,
                    content=_format_patient_memory(p),
                )
            for v in visits:
                await hindsight.retain_visit_note(
                    patient_id=v.patient_id,
                    visit_id=v.visit_id,
                    content=_format_visit_memory(v),
                    timestamp=v.visit_date or v.recorded_at,
                )
    except Exception:
        hindsight_ok = False

    await db_seed_all(patients, list(_DOCTORS_STORE.values()), visits)

    return DemoLoadResponse(
        message=f"Loaded {len(patients)} synthetic patients, {len(visits)} visits and {len(_DOCTORS_STORE)} doctors.",
        patients_loaded=len(patients),
        visits_loaded=len(visits),
        doctors_loaded=len(_DOCTORS_STORE),
        hindsight_retained=hindsight_ok,
    )


@router.post("/reset", response_model=DemoResetResponse)
async def reset_demo_data() -> DemoResetResponse:
    """Clear all session data and the database (Hindsight memories are preserved)."""
    _PATIENTS_STORE.clear()
    _VISITS_STORE.clear()
    _DOCTORS_STORE.clear()
    _STATUS_OVERRIDES.clear()
    await db_clear_all()
    return DemoResetResponse(
        message="Session data cleared. Saved patient memory is kept for briefs and chart answers.",
    )


async def seed_demo_to_db() -> None:
    """Seed demo data into Postgres if available. Called from lifespan, not at import time."""
    seed_demo_session()
    doctors = list(_DOCTORS_STORE.values())
    patients = [_PATIENTS_STORE[pid] for pid in sorted(DEMO_PATIENT_IDS) if pid in _PATIENTS_STORE]
    visits = [v for pid in sorted(DEMO_PATIENT_IDS) for v in _VISITS_STORE.get(pid, [])]
    await db_seed_all(patients, doctors, visits)
