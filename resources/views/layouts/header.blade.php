<header class="header header-sticky mainheader">
   <div class="container-fluid">
      <button class="header-toggler px-md-0 me-md-3" type="button" onclick="$('#sidebar').toggleClass('hide').trigger('statuschanged');">
         <span class="material-symbols-rounded">menu</span>
      </button>
      <a href="/" class="logo headerlogo">
         <img alt="Logo" class="mt-2" src="@php echo(file_exists(resource_path().'/brand/logo/logo_header.png') ? 'data:image/png;base64,'.base64_encode(file_get_contents(resource_path().'/brand/logo/logo_header.png')) : '/images/logo_'.app()->getLocale().'_white.png'); @endphp">
      </a>
      <ul class="header-nav header-nav-userinfo-container me-4">
         <div data-ui-slot="header.before-report"></div>
         <button class="btn btn-sm btn-outline-light link-white user-report-observation" onClick='userReportObservation({{ json_encode(DB::table('departments')->orderBy('name')->select(['id','name'])->get(), JSON_THROW_ON_ERROR) }}, <?php echo(\Ledningssystemet\Ledningssystemet\Support\Modules::inactive('finding') ? 'false' : 'true'); ?> )'>
            <span class="material-symbols-rounded">report</span>
            <span class="button-text">
@if(\Ledningssystemet\Ledningssystemet\Support\Modules::active('finding'))
   {{ __("Report observation/risk") }}
@else
   {{ __("Report risk") }}
@endif
            </span>
         </button>
         <div data-ui-slot="header.after-report"></div>
         <project-mentions></project-mentions>
         <div class="header-nav-userinfo">
            <span class="header-nav-userinfo-title">{{ __("Logged in as") }}:</span>
            <span class="header-nav-userinfo-user">{{ auth()->user()->name }}
            @if(session()->has('impersonator_id'))
               <span class="material-symbols-rounded text-warning float-none position-relative ms-1" style="top: 0.5rem;">switch_account</span>
            @endif
            </span>
         </div>
         <li class="nav-item dropdown d-flex align-items-center">
            <a class="nav-link nav-group-toggle collapsed" data-bs-toggle="dropdown" href="#" role="button" aria-haspopup="true" aria-expanded="false">
               <div>
                  <span class="material-symbols-rounded">account_circle</span>
               </div>
            </a>
            <div class="dropdown-menu dropdown-menu-end pt-0 collapse">
@if(auth()->user()->can('superadmin.edit') && !session()->has('impersonator_id'))
               <button class="dropdown-item" type="button" id="start-impersonation">
                  <span class="material-symbols-rounded">switch_account</span>
                  {{ __("Impersonate user") }}
               </button>
@endif
@if(session()->has('impersonator_id'))
               <button class="dropdown-item" type="button" id="stop-impersonation">
                  <span class="material-symbols-rounded">switch_account</span>
                  {{ __("Stop impersonation") }}
               </button>
@endif
               <a class="dropdown-item" href="/user/preferences">
                  <span class="material-symbols-rounded">tune</span>
                  {{ __("My settings") }}
               </a>
               <div data-ui-slot="header.account-menu"></div>
               <a class="dropdown-item" href="#" onclick="event.preventDefault(); window.auth.logout();">
                  <span class="material-symbols-rounded">logout</span>
                  {{ __("Log out") }}
               </a>
               <div data-ui-slot="header.account-menu-end"></div>
            </div>
         </li>
      </ul>
   </div>
   <div class="subheader">
      <div data-ui-slot="header.subheader"></div>
   </div>
   <request-progress></request-progress>
</header>
@if(auth()->user()->can('superadmin.edit') && !session()->has('impersonator_id'))
@php
   $impersonationUsers = DB::table('users')->where('id', '!=', auth()->id())
      ->orderBy('name')->orderBy('id')->get(['id', 'name', 'email', 'enabled'])
      ->map(fn ($user) => [
         'id' => $user->id,
         'name' => $user->name,
         'email' => $user->email,
         'enabled' => (bool) $user->enabled,
      ]);
@endphp
<script>
   document.getElementById('start-impersonation').addEventListener('click', function () {
      const users = {{ Illuminate\Support\Js::from($impersonationUsers) }};
      const select = $('<select />').attr({ id: 'impersonation-user', required: true }).addClass('form-select');
      select.append($('<option />').val('').text('-- ' + {{ Illuminate\Support\Js::from(__('User')) }} + ' --'));
      users.forEach(function (user) {
         const label = user.name + (user.email ? ' (' + user.email + ')' : '')
            + (user.enabled ? '' : ' - ' + {{ Illuminate\Support\Js::from(__('Deactivated user')) }});
         select.append($('<option />').val(user.id).text(label).prop('disabled', !user.enabled));
      });
      const error = $('<p />').addClass('text-danger mt-2').attr('role', 'alert').hide();
      const content = $('<div />').append(
         $('<label />').attr('for', 'impersonation-user').addClass('form-label').text({{ Illuminate\Support\Js::from(__('User')) }}),
         select,
         error
      );
      let pending = false;
      showDialog({{ Illuminate\Support\Js::from(__('Impersonate user')) }}, content, {
         dismissLabel: {{ Illuminate\Support\Js::from(__('Cancel')) }},
         actionLabel: {{ Illuminate\Support\Js::from(__('Impersonate user')) }},
         beforeClose: function () { return pending; },
         onAction: function (data, dialog) {
            if (pending) return true;
            if (!select.val()) {
               error.text({{ Illuminate\Support\Js::from(__('Required')) }}).show();
               return true;
            }
            pending = true;
            error.hide();
            dialog.find('.action-button').prop('disabled', true);
            const url = {{ Illuminate\Support\Js::from(route('api.v1.impersonation.start', ['user' => '__USER__'])) }}
               .replace('__USER__', encodeURIComponent(select.val()));
            window.axios.post(url, {}, {
               headers: { Accept: 'application/json', 'X-CSRF-TOKEN': {{ Illuminate\Support\Js::from(csrf_token()) }} }
            }).then(function () {
               window.location.assign('/');
            }).catch(function (failure) {
               pending = false;
               dialog.find('.action-button').prop('disabled', false);
               error.text(failure.response?.data?.message || {{ Illuminate\Support\Js::from(__('Due to an unknown reason, a requested action failed')) }}).show();
            });
            return true;
         }
      });
   });
</script>
@endif
@if(session()->has('impersonator_id'))
<script>
   document.getElementById('stop-impersonation').addEventListener('click', function () {
      const button = this;
      button.disabled = true;
      window.axios.post({{ Illuminate\Support\Js::from(route('api.v1.impersonation.stop')) }}, {}, {
         headers: { Accept: 'application/json', 'X-CSRF-TOKEN': {{ Illuminate\Support\Js::from(csrf_token()) }} }
      }).then(function () {
         window.location.assign('/');
      }).catch(function () {
         button.disabled = false;
         showDialog({{ Illuminate\Support\Js::from(__('Action failed')) }},
            {{ Illuminate\Support\Js::from(__('Due to an unknown reason, a requested action failed')) }}, { warning: true });
      });
   });
</script>
@endif
