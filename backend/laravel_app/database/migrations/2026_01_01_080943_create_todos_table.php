<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('todos', function (Blueprint $table) {
            $table->string('id', 36)->primary();
            $table->string('patient_id', 36);
            $table->string('title');
            $table->enum('type', ['LAB', 'IMAGING', 'Comments']);
            $table->text('details')->nullable();
            $table->boolean('completed')->default(false);
            $table->text('result')->nullable();
            $table->timestamps();
            
            $table->foreign('patient_id')->references('id')->on('patients')->onDelete('cascade');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('todos');
    }
};
