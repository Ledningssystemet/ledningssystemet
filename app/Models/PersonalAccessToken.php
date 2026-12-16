<?php

namespace Ledningssystemet\Ledningssystemet\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOneThrough;
use Illuminate\Database\Eloquent\Relations\HasManyThrough;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\MorphTo;
use Illuminate\Database\Eloquent\Relations\MorphOne;
use Illuminate\Database\Eloquent\Relations\MorphMany;
use Illuminate\Database\Eloquent\Relations\MorphToMany;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;
use Ledningssystemet\Ledningssystemet\Exceptions\SoftException;

class PersonalAccessToken extends Model
{
      public static function getPrettyName($plural = false){ if($plural) { return __("Personal access tokens"); } else { return __("Personal access token"); }}

   /**
    * Bootstrap any application services.
    *
    * @return void
    */
   public static function boot()
   {
      parent::boot();

      static::creating(function ($model) {
         if (null == $model->tokenable_type) {

         }
      });
   }
   
  
   /**
    * Appended attributes
    */
   protected $appends = [
      'access',
      'user_id',
   ];

   public function getAccessAttribute($user = null)
   {
      if(null == $user)
         $user = auth()->user();

      if(null == $user)
         return null;

      return ['create' => $user->can('create', $this), 'read' => $user->can('view', $this), 'update' => $user->can('update', $this), 'delete' => $user->can('delete', $this)];
   }
   
   public function getUserIdAttribute()
   {
      return $this->tokenable_id;
   }   

   /**
    * The attributes that shall be visible during serialization.
    */
   protected $visible = [
      'access',
      'id',
      'user_id',
      'name',
   ];
   
   /**
    * The attributes that are mass assignable.
    *
    * @var array<int, string>
    */
   protected $fillable = [
      'name',
   ];


   /**
    * The attributes that should be cast.
    *
    * @var array<string, string>
    */
   protected $casts = [
   ];
   
   public static function createFromRequest(Request $request)
   {
      $attributes = Validator::make($request->all(), [
         'name' => ['required', 'string', 'max:255'],
         'user_id' => ['required', 'integer', Rule::exists('users', 'id')],
      ])->validate();

      $user = User::findOrFail($attributes['user_id']);
      $result = $user->issuetoken();

      return [
         'id' => (string) $result->accessToken->getKey(),
         'name' => $result->accessToken->name,
         'user_id' => (string) $user->getKey(),
         'plainTextToken' => $result->plainTextToken,
      ];
   }

   /**
    * Validation rules
    *
    * @var array<int, string>
    */
   public function getModelValidationData(): array
   {
      return array_merge($this->toArray(), [
         'tokenable_type' => $this->tokenable_type,
         'tokenable_id' => $this->tokenable_id,
         'token' => $this->token,
      ]);
   }

   public function getValidationRules()
   {
      return [
         'name' => ['required', Rule::unique('personal_access_tokens')->ignore($this->id)],
         'user_id' => ['required', 'integer', Rule::exists('users', 'id')],
         'tokenable_type' => ['required', 'string'],
         'tokenable_id' => ['required', 'integer', 'min:1'],
         'token' => ['required', 'string'],
      ];
   }
}
