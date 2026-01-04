<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\PatientResource;
use App\Models\Patient;
use Illuminate\Http\Request;

class PatientController extends Controller
{
    public function index(Request $request)
    {
        $patients = Patient::where('user_id', $request->user()->id)
            ->with(['todos', 'attachments'])
            ->paginate(20);

        return PatientResource::collection($patients);
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'first_name' => 'required|string|max:255',
            'last_name' => 'required|string|max:255',
            'ward' => 'nullable|string|max:255',
            'bed_number' => 'nullable|string|max:255',
            'ip_number' => 'nullable|string|max:255',
            'sex' => 'nullable|in:Male,Female,Other',
            'age' => 'nullable|integer|min:0|max:150',
            'age_mode' => 'nullable|in:years,months,days',
            'diagnosis' => 'nullable|string',
            'date_of_admission' => 'nullable|date',
            'summary' => 'nullable|string',
        ]);

        $patient = $request->user()->patients()->create($validated);

        return new PatientResource($patient->load(['todos', 'attachments']));
    }

    public function show(Request $request, Patient $patient)
    {
        $this->authorize('view', $patient);

        return new PatientResource($patient->load(['todos', 'attachments']));
    }

    public function update(Request $request, Patient $patient)
    {
        $this->authorize('update', $patient);

        $validated = $request->validate([
            'first_name' => 'sometimes|string|max:255',
            'last_name' => 'sometimes|string|max:255',
            'ward' => 'nullable|string|max:255',
            'bed_number' => 'nullable|string|max:255',
            'ip_number' => 'nullable|string|max:255',
            'sex' => 'nullable|in:Male,Female,Other',
            'age' => 'nullable|integer|min:0|max:150',
            'age_mode' => 'nullable|in:years,months,days',
            'diagnosis' => 'nullable|string',
            'date_of_admission' => 'nullable|date',
            'summary' => 'nullable|string',
        ]);

        $patient->update($validated);

        return new PatientResource($patient->load(['todos', 'attachments']));
    }

    public function destroy(Request $request, Patient $patient)
    {
        $this->authorize('delete', $patient);

        $patient->delete();

        return response()->json(['message' => 'Patient deleted successfully']);
    }
}
