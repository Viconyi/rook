<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\AttachmentResource;
use App\Models\Attachment;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

class AttachmentController extends Controller
{
    public function upload(Request $request)
    {
        $validated = $request->validate([
            'file' => 'required|file|max:10240', // max 10MB
            'patient_id' => 'nullable|uuid|exists:patients,id',
            'todo_id' => 'nullable|uuid|exists:todos,id',
        ]);

        // Verify user has access to patient/todo
        if ($request->patient_id) {
            $patient = $request->user()->patients()->find($request->patient_id);
            if (!$patient) {
                return response()->json(['message' => 'Patient not found'], 403);
            }
        }

        if ($request->todo_id) {
            $todo = \App\Models\Todo::find($request->todo_id);
            if (!$todo || $todo->patient->user_id !== $request->user()->id) {
                return response()->json(['message' => 'Todo not found'], 403);
            }
        }

        $file = $request->file('file');
        $filename = $file->hashName();
        $path = Storage::disk('public')->putFileAs('attachments', $file, $filename);

        $attachment = Attachment::create([
            'patient_id' => $request->patient_id,
            'todo_id' => $request->todo_id,
            'file_name' => $file->getClientOriginalName(),
            'file_path' => $path,
            'file_type' => $file->getClientMimeType(),
            'file_size' => $file->getSize(),
        ]);

        return new AttachmentResource($attachment);
    }
}
