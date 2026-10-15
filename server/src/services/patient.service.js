import { Patient } from '../models/patient.model.js';
import { ApiError } from '../utils/ApiError.js';

class PatientService {
  async searchPatients(queryString) {
    if (!queryString || queryString.trim().length === 0) {
      // Return recent 15 patients
      return Patient.find()
        .sort({ createdAt: -1 })
        .limit(15)
        .lean();
    }

    const trimmed = queryString.trim();
    const isIdPattern = /^PT-\d+$/i.test(trimmed);
    const isNumeric = /^\d+$/.test(trimmed);

    let query;
    if (isIdPattern) {
      query = { patientId: { $regex: new RegExp(`^${trimmed}$`, 'i') } };
    } else if (isNumeric) {
      query = { mobile: { $regex: trimmed, $options: 'i' } };
    } else {
      query = {
        $or: [
          { name: { $regex: trimmed, $options: 'i' } },
          { patientId: { $regex: trimmed, $options: 'i' } },
          { mobile: { $regex: trimmed, $options: 'i' } },
        ],
      };
    }

    return Patient.find(query)
      .limit(20)
      .lean();
  }

  async getPatientById(id) {
    const patient = await Patient.findById(id).lean();
    if (!patient) {
      throw ApiError.notFound('Patient not found');
    }
    return patient;
  }

  async createPatient(patientData) {
    const { name, mobile, gender, dob, email, bloodGroup, address } = patientData;

    const newPatient = new Patient({
      name,
      mobile,
      gender,
      dob,
      email,
      bloodGroup,
      address,
    });

    await newPatient.save();
    return newPatient.toObject();
  }
}

export const patientService = new PatientService();
