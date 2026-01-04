<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\TodoResource;
use App\Models\Patient;
use App\Models\Todo;
use Illuminate\Http\Request;

class TodoController extends Controller
{
    public function store(Request $request, Patient $patient)
    {
        $this->authorize('view', $patient);

        $validated = $request->validate([
            'title' => 'required|string|max:255',
            'type' => 'required|in:LAB,IMAGING,Comments',
            'details' => 'nullable|string',
        ]);

        $todo = $patient->todos()->create($validated);

        return new TodoResource($todo->load('attachments'));
    }

    public function complete(Request $request, Todo $todo)
    {
        $this->authorize('view', $todo->patient);

        $validated = $request->validate([
            'result' => 'nullable|string',
        ]);

        $todo->update([
            'completed' => true,
            'result' => $validated['result'] ?? null,
        ]);

        return new TodoResource($todo);
    }

    public function revert(Request $request, Todo $todo)
    {
        $this->authorize('view', $todo->patient);

        $todo->update([
            'completed' => false,
            'result' => null,
        ]);

        return new TodoResource($todo);
    }
}
