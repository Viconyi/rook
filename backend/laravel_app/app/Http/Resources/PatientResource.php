<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class PatientResource extends JsonResource
{
    /**
     * Transform the resource into an array.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'user_id' => $this->user_id,
            'first_name' => $this->first_name,
            'last_name' => $this->last_name,
            'ward' => $this->ward,
            'bed_number' => $this->bed_number,
            'ip_number' => $this->ip_number,
            'sex' => $this->sex,
            'age' => $this->age,
            'age_mode' => $this->age_mode,
            'diagnosis' => $this->diagnosis,
            'date_of_admission' => $this->date_of_admission,
            'summary' => $this->summary,
            'todos' => TodoResource::collection($this->whenLoaded('todos')),
            'attachments' => AttachmentResource::collection($this->whenLoaded('attachments')),
            'created_at' => $this->created_at,
            'updated_at' => $this->updated_at,
        ];
    }
}
