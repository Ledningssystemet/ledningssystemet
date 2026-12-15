@extends('layouts.master')

@section('container')

<script>
$(function() {
   $('#tableContainer').jtable({
      title: '&nbsp;',
      paging: true,
      searchfield: true,
      tableId: 'activitiestable',
      bootstrap: true,
      accordion: true,
      messages: {
         addNewRecord: '{{ __('Add new activity') }}',
      },
      filter: {
         showcompleted: {
            type: 'checkbox',
            value: '1',
            checked: false,
            text: '{{ __('Show completed activities') }}',
         },
      },
      actions: {
         listAction: '/api/v1/items/Activity<?php if(request()->url() == url('/user/activities')) { echo '?showmyonly=1'; } ?>',
         updateAction: '/api/v1/items/Activity',
         deleteAction: '/api/v1/items/Activity',
      },
      fields: {
         id: {
            key: true,
            list: false,
            create: false,
            edit: false,
         },
         name: {
            title: '{{ __('Name') }}',
            create: true,
            edit: true,
            list: true,
            listClass: 'd-inline-block col-10',
            required: true,
            maxlength: 255,
            header: true,
            display: function (data) {
               let retval = $('<span />')
                  .css({'display': 'flex', 'align-items': 'center'})
                  .append($('<span />')
                     .text(data.record.name));
               return retval;
            }
         },
         responsible_user_id: {
            title: '{{ __('Responsible user') }}',
            create: true,
            edit: true,
            list: true,
            listClass: 'd-inline-block col-4',
            defaultValue: {{ auth()->user()->id  }},
            options: [
               { Value: null, DisplayText: '{{ __("None assigned") }}' },
                  @foreach(Ledningssystemet\Ledningssystemet\Models\User::orderBy('name')->get()->each->setAppends([]) as $obj)
               {
                  Value: {{$obj->id}}, DisplayText: @php echo(json_encode($obj->name)); @endphp, Disabled: @php echo(!$obj->enabled ? 'true' : 'false'); @endphp },
               @endforeach
            ]
         },
         due: {
            title: '{{ __('Due') }}',
            type: 'date',
            width: '10%',
            defaultValue: '{{ date("Y-m-d", strtotime("+3 MONTHS")) }}',
            list: true,
            edit: true,
            create: true,
            required: true,
            listClass: 'd-inline-block col-4',
         },
         hr0: {
            list: true,
            edit: false,
            create: false,
            display: function (data) {
               return $('<hr />');
            }
         },
         description: {
            title: '{{ __('Description') }}',
            type: 'textarea',
            create: true,
            edit: true,
            list: true,
            required: true,
         },
         hr1: {
            list: true,
            edit: false,
            create: false,
            display: function (data) {
               return $('<hr />');
            }
         },
         intervalnum: {
            title: '{{ __('Interval') }}',
            type: 'number',
            width: '10%',
            min: 1,
            max: 999,
            defaultValue: 1,
            step: 1,
            list: true,
            edit: true,
            create: true,
            display: function (data) {
               if (data.record.intervaltype) {
                  return $('<span />')
                     .text('{{ __("Every") }} ' + data.record.intervalnum + ' ' + data.record.intervaltypetext);
               } else
                  return $('<span />')
                     .text('{{ __("Not recurring") }}');
            }
         },
         intervaltype: {
            title: '{{ __('Interval type') }}',
            width: '10%',
            list: false,
            edit: true,
            create: true,
            options: [
               {Value: null, DisplayText: '{{__("No recurring actitivity") }}'},
               {Value: 'DAYS', DisplayText: '{{ __("Days") }}'},
               {Value: 'MONTHS', DisplayText: '{{ __("Months") }}'},
               {Value: 'YEARS', DisplayText: '{{ __("Years") }}'},
            ]
         },
         hr2: {
            list: true,
            edit: false,
            create: false,
            display: function (data) {
               return $('<hr />');
            }
         },
         commands: {
            sorting: false,
            edit: false,
            create: false,
            footer: true,
            display: function (data) {
               if (!data.record.completed_at) {
                  return $('<button />')
                     .addClass('btn btn-outline-primary btn-sm completedbutton')
                     .text('{{ __('Completed') }}')
                     .prepend($('<span />')
                        .addClass('material-symbols-rounded')
                        .text('check'))
                     .click(function () {
                        userFinishActivity(data.record.id, function () {
                           $('#tableContainer').jtable('reload');
                        });
                     });
               } else {
                  return $('<span />');
               }
            }
         },
         showHistory: showHistoryField('Activity', $('#tableContainer')),
         showMessages: showMessagesField('Activity', $('#tableContainer')),
      },
      formCreated: function (event, data) {
      },
      recordsLoaded: function (event, data) {
         if (data.serverResponse.data) {
            data.serverResponse.data.forEach((obj) => {

               if (!obj.responsible_user_id) {
                  $(event.target).find('[data-record-key="' + obj.id + '"] .jtable-field-text[data-jtable-fieldname="responsible_user_id"] .jtable-field-label').addClass('text-danger');
                  $(event.target).find('[data-record-key="' + obj.id + '"] .jtable-edit-command .material-symbols-rounded').addClass('text-danger');
                  $(event.target).find('[data-record-key="' + obj.id + '"] .jtable-delete-command').remove();
                  $(event.target).find('[data-record-key="' + obj.id + '"] .completedbutton').closest('.jtable-cell-content').remove();
               }

               if (obj.responsible_user_id && (obj.responsible_user_id != {{ auth()->user()->id }})) {
                  $(event.target).find('[data-record-key="' + obj.id + '"] .completedbutton').closest('.jtable-cell-content').remove();
               }

            });
         } else {
            if (!data.serverResponse.responsible_user_id) {
               $(event.target).find('[data-record-key="' + data.serverResponse.id + '"] .jtable-field-text[data-jtable-fieldname="responsible_user_id"] .jtable-field-label').addClass('text-danger');
               $(event.target).find('[data-record-key="' + data.serverResponse.id + '"] .jtable-edit-command .material-symbols-rounded').addClass('text-danger');
               $(event.target).find('[data-record-key="' + data.serverResponse.id + '"] .jtable-delete-command').remove();
               $(event.target).find('[data-record-key="' + data.serverResponse.id + '"] .completedbutton').closest('.jtable-cell-content').remove();
            }

            if (data.serverResponse.responsible_user_id && (data.serverResponse.responsible_user_id != {{ auth()->user()->id }})) {
               $(event.target).find('[data-record-key="' + data.serverResponse.id + '"] .completedbutton').closest('.jtable-cell-content').remove();
            }

         }
      },
   });
   $('#tableContainer').jtable('load');
});
</script>
<div class="alert alert-info" role="alert">
   <span class="material-symbols-rounded me-2">info</span>
   {{ __('New activities cannot be created anymore. Please create a new project instead and add activities to that project.') }}
</div>
<div id="tableContainer"></div>
@endsection
