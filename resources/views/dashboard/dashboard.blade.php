@php if(!Auth::user()->canAny(['dashboard.read'])) abort(403); @endphp
<?php
   
   $department = intval(request()->input('department_id', 0));
   if(0 == $department)
      $department = null;
   else
      $department = \Ledningssystemet\Ledningssystemet\Models\Department::findOrFail($department)->setAppends([]);
   
?>
@extends('layouts.master')
@section('container')

<style>
   div:has(>.status-container):not(:has(.status-item)){
      display: none;
   }

   .kpi-summary-card {
      min-height: 200px;
      padding: 14px;
      margin: 0;
      border: 1px solid #dce5e9;
      border-radius: 8px;
      background: linear-gradient(125deg, #fff, #fbfdfe);
      box-shadow: 0 2px 8px #1c34400c;
   }

   .kpi-dashboard {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      gap: 16px;
      margin: 0;
   }

   @media (min-width: 768px) {
      .kpi-dashboard {
         grid-template-columns: repeat(2, minmax(0, 1fr));
      }
   }

   .kpi-summary-heading {
      display: flex;
      align-items: center;
      gap: 11px;
      min-width: 0;
      margin-bottom: 5px;
   }

   .kpi-summary-icon {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex: 0 0 34px;
      width: 34px;
      height: 34px;
      border-radius: 50%;
      background: #e0f3f5;
      color: #16869a;
      font-size: 19px;
   }

   .kpi-summary-title {
      min-width: 0;
      overflow: hidden;
      color: #152c38;
      font-size: 13px;
      font-weight: 600;
      line-height: 1.3;
      text-overflow: ellipsis;
      white-space: nowrap;
   }

   .kpi-summary-context {
      margin-top: 2px;
      color: #59758a;
      font-size: 11px;
      font-weight: 400;
   }

   .kpi-summary-card .card-body {
      display: flex;
      flex: 1 1 auto;
      flex-direction: column;
      min-height: 0;
      padding: 0;
   }

   .kpi-summary-value {
      margin: 1px 0 0;
      color: #126f88;
      font-size: 28px;
      font-weight: 700;
      line-height: 1.15;
   }

   .kpi-summary-chart {
      min-height: 72px;
      margin-top: auto;
   }

   .system-bubble-card {
      min-height: 280px;
   }

   .kpicontainer .card-footer.kpi-summary-footer {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      margin-top: 3px;
      padding: 7px 0 0;
      border-top: 1px solid #e8eef0;
      background: transparent;
      color: #59758a;
      font-size: 10px;
      font-style: normal;
   }

   .kpi-summary-footer .material-symbols-rounded {
      color: #59758a;
      font-size: 17px;
   }
</style>

<div class="department-selector">
   <div class="d-inline-block department-header col col-12 col-md-8"><h1><?php echo(null == $department ? config('ledningssystemet.company_name') : $department->name); ?></h1></div>
   <div class="d-inline-block department-select form-group mb-3 col col-12 col-md-4">
      <select id="department_id" class="form-control form-select input-rounded" style="font-size: 0.9rem;" onChange="window.location='/dashboard?department_id='+$(this).val();">
         <option value="0" <?php echo((null == $department) ? "selected=\"selected\"" : ""); ?>>{{ __("Show all") }}</option>
   @foreach(\Ledningssystemet\Ledningssystemet\Models\Department::orderBy('name')->select(['id','name'])->get()->each->setAppends([]) as $obj)
         <option value="{{ $obj->id }}" <?php echo(((null != $department) && ($obj->id == $department->id)) ? "selected=\"selected\"" : ""); ?>>{{ $obj->name }}</option>
   @endforeach
      </select>
   </div>
</div>
<ul class="nav nav-tabs" id="pageTabs" role="tablist">
  <li class="nav-item" role="presentation">
    <button class="nav-link active" id="todotab" data-bs-toggle="tab" data-bs-target="#todotabcontent" type="button" role="tab" aria-controls="todotab" aria-selected="true">{{ __("To do") }}</button>
 </li>
  <li class="nav-item" role="presentation">
    <button class="nav-link" id="risktab" data-bs-toggle="tab" data-bs-target="#risktabcontent" type="button" role="tab" aria-controls="risktab" aria-selected="true">{{ __("Risk overview") }}</button>
  </li>
  <li class="nav-item" role="presentation">
    <button class="nav-link" id="kpitab" data-bs-toggle="tab" data-bs-target="#kpitabcontent" type="button" role="tab" aria-controls="kpitab" aria-selected="true">{{ __("Process metrics") }}</button>
  </li>
  <li class="nav-item" role="presentation">
    <button class="nav-link" id="systemmetricstab" data-bs-toggle="tab" data-bs-target="#systemmetricstabcontent" type="button" role="tab" aria-controls="systemmetricstab" aria-selected="true">{{ __("System utilization") }}</button>
  </li>
</ul>
<div class="tab-content" id="tabContents">
   <div class="tab-pane fade show active" id="todotabcontent" role="tabpanel" aria-labelledby="todotab">
      <div class="dashboard row">
         <div class="departmentcontainer">
            <div class="container row">
               <div class="col col-12 col-md-6">
                  <div class="department-container-header">{{ __("Inventory") }}</div>
                  <div class="container status-container">
@foreach(array_merge(\Ledningssystemet\Ledningssystemet\Models\RequirementSource::getItemsStatus($department), \Ledningssystemet\Ledningssystemet\Models\Process::getItemsStatus($department), \Ledningssystemet\Ledningssystemet\Models\InformationType::getItemsStatus($department), \Ledningssystemet\Ledningssystemet\Models\Asset::getItemsStatus($department), \Ledningssystemet\Ledningssystemet\Models\Customer::getItemsStatus($department), \Ledningssystemet\Ledningssystemet\Models\Supplier::getItemsStatus($department), \Ledningssystemet\Ledningssystemet\Models\Agreement::getItemsStatus($department),\Ledningssystemet\Ledningssystemet\Models\Control::getItemsStatus($department), \Ledningssystemet\Ledningssystemet\Models\ProcessSustainabilityAspect::getItemsStatus($department), \Ledningssystemet\Ledningssystemet\Models\Chemical::getItemsStatus($department)) as $issue)
               <div class="container status-item">
                  <span class="badge bg-{{ $issue['level'] }}">{{ $issue['count'] }}</span>
@if($issue['url'])
                     <a class="status-item-link" href="{{ $issue['url'] }}">{{ $issue['text'] }}</a>
@else
                     {{ $issue['text'] }}
@endif                  
               </div>
@endforeach
                  </div>
               </div>

               <div class="col col-12 col-md-6">
                  <div class="department-container-header">{{ __("Assess and mitigate") }}</div>
                  <div class="container status-container">
@foreach(array_merge(\Ledningssystemet\Ledningssystemet\Models\Risk::getItemsStatus($department), \Ledningssystemet\Ledningssystemet\Models\ComplianceEvaluation::getItemsStatus($department), \Ledningssystemet\Ledningssystemet\Models\Finding::getItemsStatus($department), \Ledningssystemet\Ledningssystemet\Models\Incident::getItemsStatus($department), \Ledningssystemet\Ledningssystemet\Models\ControlAction::getItemsStatus($department)) as $issue)
               <div class="container status-item">
                  <span class="badge bg-{{ $issue['level'] }}">{{ $issue['count'] }}</span>
@if($issue['url'])
                     <a class="status-item-link" href="{{ $issue['url'] }}">{{ $issue['text'] }}</a>
@else
                     {{ $issue['text'] }}
@endif                  
               </div>
@endforeach
                  </div>
               </div>
               
               <div class="col col-12 col-md-6">
                  <div class="department-container-header">{{ __("Measure and improve") }}</div>
                  <div class="container status-container">
@foreach(array_merge(\Ledningssystemet\Ledningssystemet\Models\ProcessPerformanceMetric::getItemsStatus($department), \Ledningssystemet\Ledningssystemet\Models\Objective::getItemsStatus($department)) as $issue)
               <div class="container status-item">
                  <span class="badge bg-{{ $issue['level'] }}">{{ $issue['count'] }}</span>
@if($issue['url'])
                     <a class="status-item-link" href="{{ $issue['url'] }}">{{ $issue['text'] }}</a>
@else
                     {{ $issue['text'] }}
@endif                  
               </div>
@endforeach
                  </div>
               </div>
               
               <div class="col col-12 col-md-6">
                  <div class="department-container-header">{{ __("Employee management") }}</div>
                  <div class="container status-container">
@foreach(array_merge(\Ledningssystemet\Ledningssystemet\Models\Employee::getItemsStatus($department), \Ledningssystemet\Ledningssystemet\Models\EmployeeRole::getItemsStatus($department), \Ledningssystemet\Ledningssystemet\Models\Competence::getItemsStatus($department)) as $issue)
               <div class="container status-item">
                  <span class="badge bg-{{ $issue['level'] }}">{{ $issue['count'] }}</span>
@if($issue['url'])
                     <a class="status-item-link" href="{{ $issue['url'] }}">{{ $issue['text'] }}</a>
@else
                     {{ $issue['text'] }}
@endif                  
               </div>
@endforeach
                  </div>
               </div>
               
               <div class="col col-12 col-md-6">
                  <div class="department-container-header">{{ __("Coordination") }}</div>
                  <div class="container status-container">
@foreach(array_merge(  \Ledningssystemet\Ledningssystemet\Models\Activity::getItemsStatus($department), \Ledningssystemet\Ledningssystemet\Models\LibraryDocument::getItemsStatus($department)) as $issue)
               <div class="container status-item">
                  <span class="badge bg-{{ $issue['level'] }}">{{ $issue['count'] }}</span>
@if($issue['url'])
                     <a class="status-item-link" href="{{ $issue['url'] }}">{{ $issue['text'] }}</a>
@else
                     {{ $issue['text'] }}
@endif                  
               </div>
@endforeach
                  </div>
               </div>

               <div class="col col-12 col-md-6">
                  <div class="department-container-header">{{ __("Application settings") }}</div>
                  <div class="container status-container">
@foreach(array_merge(\Ledningssystemet\Ledningssystemet\Models\Site::getItemsStatus($department), \Ledningssystemet\Ledningssystemet\Models\Department::getItemsStatus($department), \Ledningssystemet\Ledningssystemet\Models\Role::getItemsStatus($department)) as $issue)
               <div class="container status-item">
                  <span class="badge bg-{{ $issue['level'] }}">{{ $issue['count'] }}</span>
@if($issue['url'])
                     <a class="status-item-link" href="{{ $issue['url'] }}">{{ $issue['text'] }}</a>
@else
                     {{ $issue['text'] }}
@endif
               </div>
@endforeach
                  </div>
               </div>


            </div>
         </div>
      </div>
   </div>
  <div class="tab-pane fade show" id="risktabcontent" role="tabpanel" aria-labelledby="risktab">
      <div class="dashboard row">
         <x-risk-matrix department_id="{{ (null == $department) ? 0 : $department->id }}" />
      </div>
   </div>
   <div class="tab-pane fade show" id="kpitabcontent" role="tabpanel" aria-labelledby="kpitab">
      <div class="dashboard kpi-dashboard">
<?php
   foreach(((null == $department) ? \Ledningssystemet\Ledningssystemet\Models\Process::orderBy('name')->select(['id','name'])->get()->each->setAppends([]) : \Ledningssystemet\Ledningssystemet\Models\Process::whereNotNull('department_id')->where('department_id', $department->id)->orderBy('name')->select(['id','name'])->get()->each->setAppends([])) as $process)
   {
      $metrics = $process->int_process_performance_metrics;
      if(0 < count($metrics))
      {
   ?>
   @foreach($metrics as $metric)
      <div class="card kpicontainer kpi-summary-card" data-kpi-id="{{ $process->id }}-{{ $metric->id }}">
         <div class="kpi-summary-heading">
            <span class="material-symbols-rounded kpi-summary-icon" aria-hidden="true">monitoring</span>
            <div class="kpi-summary-title">
               <div>{{ $metric->name }}</div>
               <div class="kpi-summary-context">{{ __("Process") }} {{ $process->name }}</div>
            </div>
         </div>
   <?php
   $data = $metric->int_process_performance_metric_reports()->orderBy('reporting_date_at')->take(-20)->get();
   ?>   
   @if(0 == count($data))
         <div class="card-body justify-content-center">
            {{ __("No reports available") }}
         </div>
      </div>
   @else
   @if($metric->quantitative)   
         <div class="card-body quantitative">
            <div class="kpi-summary-value">{{ number_format($data->last()->calculatedvalue, $metric->precision, ',', ' ') }} {{ $metric->unit }}</div>
            <div id="kpi-{{ $process->id}}-{{ $metric->id }}" class="kpi-summary-chart"></div>
         </div>
         <div class="card-footer kpi-summary-footer">
            <span>{{ __("Last report") }} {{ $data->last()->reporting_date_at}}</span>
            <span class="material-symbols-rounded" aria-hidden="true">chevron_right</span>
         </div>
      </div>
      <script>
         $(function(){
            var chartArea = $('.kpicontainer[data-kpi-id="{{ $process->id }}-{{ $metric->id }}"] #kpi-{{ $process->id}}-{{ $metric->id }}');
            showKpi(chartArea, [
   @foreach($data as $dataitem)
               { date: '{{ $dataitem->reporting_date_at }}', value: {{ number_format($dataitem->calculatedvalue, $metric->precision, '.','') }} },
   @endforeach         
            ], '', true);
         });
      
      </script>
   @else
         <div class="card-body non-quantitative">
            <div class="kpi-summary-value">{{ $data->last()->comment }}</div>
         </div>
         <div class="card-footer kpi-summary-footer">
            <span>{{ __("Last report") }} {{ $data->last()->reporting_date_at}}</span>
            <span class="material-symbols-rounded" aria-hidden="true">chevron_right</span>
         </div>
      </div>
   @endif
   @endif
      
   @endforeach

   <?php      
      }
   }
   ?>
      </div>
   </div>
    <script>

      $(function(){

           const activityRows = [
           [
              @json(__("Month")),
              @json(__("Findings")),
              @json(__("Risks")),
@if(!$department)      
              @json(__("Activities")),
              @json(__("Control actions"))
@endif
            ],
<?php
   $findings = DB::table('findings')
      ->select(DB::raw('count(*) as itemcount, SUBSTR(created_at, 1, 7) AS month'))
      ->where('created_at', '>=', date("Y-m-d", strtotime("FIRST DAY OF -13 MONTHS"))." 00:00:00")
      ->when($department, function($query, $department){
         $query->where('department_id', $department->id);
      })
      ->groupBy('month')
      ->get()
      ->keyBy('month')
      ->toArray();

   $risks = DB::table('risks')
      ->select(DB::raw('count(*) as itemcount, SUBSTR(created_at, 1, 7) AS month'))
      ->where('created_at', '>=', date("Y-m-d", strtotime("FIRST DAY OF -13 MONTHS"))." 00:00:00")
      ->when($department, function($query, $department){
         $query->where('department_id', $department->id);
      })
      ->groupBy('month')
      ->get()
      ->keyBy('month')
      ->toArray();
   
   $activities = null;
   $control_actions = null;
   
if(!$department)      
{
   $activities = DB::table('activities')
      ->select(DB::raw('count(*) as itemcount, SUBSTR(created_at, 1, 7) AS month'))
      ->where('created_at', '>=', date("Y-m-d", strtotime("FIRST DAY OF -13 MONTHS"))." 00:00:00")
      ->groupBy('month')
      ->get()
      ->keyBy('month')
      ->toArray();
      
   $control_actions = DB::table('control_actions')
      ->select(DB::raw('count(*) as itemcount, SUBSTR(created_at, 1, 7) AS month'))
      ->where('created_at', '>=', date("Y-m-d", strtotime("FIRST DAY OF -13 MONTHS"))." 00:00:00")
      ->groupBy('month')
      ->get()
      ->keyBy('month')
      ->toArray();
}

for($i = -12; $i <= 0; $i++)
{
?>   
            [   '{{ date("Y-m", strtotime($i." MONTHS")) }}',
                {{ array_key_exists(date("Y-m", strtotime($i." MONTHS")), $findings) ? $findings[date("Y-m", strtotime($i." MONTHS"))]->itemcount : 0 }},
                {{ array_key_exists(date("Y-m", strtotime($i." MONTHS")), $risks) ? $risks[date("Y-m", strtotime($i." MONTHS"))]->itemcount : 0 }},
@if(!$department)      
                {{ array_key_exists(date("Y-m", strtotime($i." MONTHS")), $activities) ? $activities[date("Y-m", strtotime($i." MONTHS"))]->itemcount : 0 }},
                {{ array_key_exists(date("Y-m", strtotime($i." MONTHS")), $control_actions) ? $control_actions[date("Y-m", strtotime($i." MONTHS"))]->itemcount : 0 }},
@endif                
            ],
<?php
}
?>
         ];

         const activityColors = ['#16869a', '#0c7b80', '#e19a36', '#8064a2'];
         const activityChartIds = ['findings', 'risks'
@if(!$department)
            , 'activities', 'control-actions'
@endif
         ];

         activityRows[0].slice(1).forEach((label, index) => {
            const chartId = activityChartIds[index];
            const chartContainer = document.getElementById(`system-activity-chart-${chartId}`);
            const valueContainer = document.getElementById(`system-activity-value-${chartId}`);
            const values = activityRows.slice(1).map(row => Number(row[index + 1]));

            if (!chartContainer || !valueContainer) {
               throw new Error(`System activity graph container is missing: ${chartId}`);
            }

            valueContainer.textContent = String(values[values.length - 1] ?? 0);
            window.mountGraphChart(chartContainer, {
               type: 'line',
               height: 78,
               ariaLabel: label,
               data: {
                  labels: activityRows.slice(1).map(row => row[0]),
                  datasets: [{
                     label,
                     data: values,
                     borderColor: activityColors[index % activityColors.length],
                     backgroundColor: `${activityColors[index % activityColors.length]}26`,
                     borderWidth: 2,
                     pointRadius: 2.5,
                     pointHoverRadius: 4,
                     pointBackgroundColor: activityColors[index % activityColors.length],
                     pointBorderColor: '#fff',
                     fill: true,
                     tension: 0.3,
                  }],
               },
               options: {
                  plugins: {
                     legend: { display: false },
                  },
                  scales: {
                     x: {
                        display: false,
                        grid: { display: false },
                        border: { display: false },
                        ticks: { display: false },
                     },
                     y: {
                        display: false,
                        grid: { display: false },
                        border: { display: false },
                        ticks: { display: false },
                     },
                  },
               },
            });
         });

         const departmentRiskRows = [
          ['ID', @json(__("Avg days for approval")), @json(__("Avg risk level")), @json(__("Department")), @json(__("Number of risks"))],
<?php
$hasData = false;
foreach(Ledningssystemet\Ledningssystemet\Models\Department::get() as $dept)
{
   if($department && $department->id && ($dept->id != $department->id))
      continue;
   
   $riskcount =  Ledningssystemet\Ledningssystemet\Models\Risk::where('department_id', $dept->id)->whereNotNull('assessed_at')->count();
   if(!$riskcount)
      continue;
   $depdata = Ledningssystemet\Ledningssystemet\Models\Risk
      ::whereNotNull('risks.assessed_at')
      ->where('risks.department_id', $dept->id)
      ->leftJoin('risk_level_mappings', function($join){
         $join
            ->on('risks.probability_id', '=', 'risk_level_mappings.probability_level_id')
            ->on('risks.consequence_id', '=', 'risk_level_mappings.consequence_level_id');
      })
      ->leftJoin('risk_levels', 'risk_level_mappings.risk_level_id', '=', 'risk_levels.id')
      ->select([
         DB::raw('ROUND(AVG(DATEDIFF(risks.assessed_at,risks.created_at))) as avgtime'),
         DB::raw('ROUND(AVG(risk_levels.ordinal),1) AS riskordinal'),
      ])->first();
   $hasData = true;

?>
             ['',    {{ $depdata->avgtime }},              {{ $depdata->riskordinal }},      @json($dept->name),  {{ $riskcount }}],
<?php
}
$hasDepartmentRiskData = $hasData;
?>
          ];

@if($hasDepartmentRiskData)
         window.mountGraphChart(document.getElementById('riskmanagementcontainer'), {
            type: 'bubble',
            height: 210,
            ariaLabel: @json(__("Risk management by department")),
            data: {
               datasets: [{
                  label: @json(__("Department")),
                  data: departmentRiskRows.slice(1).map(row => ({
                     x: row[1],
                     y: row[2],
                     r: Math.min(24, Math.max(5, Math.sqrt(Number(row[4])) * 3)),
                     label: row[3],
                     count: Number(row[4]),
                  })),
                  backgroundColor: '#0c7b80aa',
               }],
            },
            options: {
               plugins: {
                  legend: { display: false },
               },
               scales: {
                  x: {
                     type: 'linear',
                     grid: { color: '#e8eef0' },
                     ticks: { color: '#59758a' },
                     title: {
                        display: true,
                        text: @json(__("Avg days for approval")),
                     },
                  },
                  y: {
                     type: 'linear',
                     grid: { color: '#e8eef0' },
                     ticks: { color: '#59758a' },
                     title: {
                        display: true,
                        text: @json(__("Avg risk level")),
                     },
                  },
               },
            },
         });
@endif

         const riskOwnerRows = [
          ['ID', @json(__("Avg days for approval")), @json(__("Avg risk level")), @json(__("Risk owner")), @json(__("Number of risks"))],
<?php
$hasData = false;
foreach(Ledningssystemet\Ledningssystemet\Models\Risk
   ::whereNotNull('assessed_at')
   ->when($department, function($query, $department) {
      $query->where('department_id', $department->id); 
   })
   ->whereNotNull('riskowner_id')
   ->select('riskowner_id')
   ->distinct()
   ->pluck('riskowner_id')
   ->toArray() as $roid)
{
   $riskowner = Ledningssystemet\Ledningssystemet\Models\User::findOrFail($roid);
   $riskcount =  Ledningssystemet\Ledningssystemet\Models\Risk::where('riskowner_id', $riskowner->id)->whereNotNull('assessed_at')->count();
   
   if(!$riskcount)
      continue;
   
   $depdata = Ledningssystemet\Ledningssystemet\Models\Risk
      ::whereNotNull('risks.assessed_at')
      ->where('risks.riskowner_id', $riskowner->id)
      ->leftJoin('risk_level_mappings', function($join){
         $join
            ->on('risks.probability_id', '=', 'risk_level_mappings.probability_level_id')
            ->on('risks.consequence_id', '=', 'risk_level_mappings.consequence_level_id');
      })
      ->leftJoin('risk_levels', 'risk_level_mappings.risk_level_id', '=', 'risk_levels.id')
      ->select([
         DB::raw('ROUND(AVG(DATEDIFF(risks.assessed_at,risks.created_at))) as avgtime'),
         DB::raw('ROUND(AVG(risk_levels.ordinal),1) AS riskordinal'),
      ])->first();
   $hasData = true;

?>
             ['',    {{ $depdata->avgtime }},              {{ $depdata->riskordinal }},      @json($riskowner->name),  {{ $riskcount }}],
<?php
}
$hasRiskOwnerData = $hasData;
?>
          ];

@if($hasRiskOwnerData)
         window.mountGraphChart(document.getElementById('riskownercontainer'), {
            type: 'bubble',
            height: 210,
            ariaLabel: @json(__("Risk management by risk owner")),
            data: {
               datasets: [{
                  label: @json(__("Risk owner")),
                  data: riskOwnerRows.slice(1).map(row => ({
                     x: row[1],
                     y: row[2],
                     r: Math.min(24, Math.max(5, Math.sqrt(Number(row[4])) * 3)),
                     label: row[3],
                     count: Number(row[4]),
                  })),
                  backgroundColor: '#779a9eaa',
               }],
            },
            options: {
               plugins: {
                  legend: { display: false },
               },
               scales: {
                  x: {
                     type: 'linear',
                     grid: { color: '#e8eef0' },
                     ticks: { color: '#59758a' },
                     title: {
                        display: true,
                        text: @json(__("Avg days for approval")),
                     },
                  },
                  y: {
                     type: 'linear',
                     grid: { color: '#e8eef0' },
                     ticks: { color: '#59758a' },
                     title: {
                        display: true,
                        text: @json(__("Avg risk level")),
                     },
                  },
               },
            },
         });
@endif

      });
   </script>

   <div class="tab-pane fade show" id="systemmetricstabcontent" role="tabpanel" aria-labelledby="systemmetricstab">
      <div class="kpi-dashboard">
         <div class="card kpi-summary-card system-graph-card">
            <div class="kpi-summary-heading">
               <span class="material-symbols-rounded kpi-summary-icon" aria-hidden="true">monitoring</span>
               <div class="kpi-summary-title">{{ __("Findings") }}</div>
            </div>
            <div class="card-body">
               <div class="kpi-summary-value" id="system-activity-value-findings">0</div>
               <div class="kpi-summary-chart" id="system-activity-chart-findings"></div>
            </div>
         </div>
         <div class="card kpi-summary-card system-graph-card">
            <div class="kpi-summary-heading">
               <span class="material-symbols-rounded kpi-summary-icon" aria-hidden="true">monitoring</span>
               <div class="kpi-summary-title">{{ __("Risks") }}</div>
            </div>
            <div class="card-body">
               <div class="kpi-summary-value" id="system-activity-value-risks">0</div>
               <div class="kpi-summary-chart" id="system-activity-chart-risks"></div>
            </div>
         </div>
@if(!$department)
         <div class="card kpi-summary-card system-graph-card">
            <div class="kpi-summary-heading">
               <span class="material-symbols-rounded kpi-summary-icon" aria-hidden="true">monitoring</span>
               <div class="kpi-summary-title">{{ __("Activities") }}</div>
            </div>
            <div class="card-body">
               <div class="kpi-summary-value" id="system-activity-value-activities">0</div>
               <div class="kpi-summary-chart" id="system-activity-chart-activities"></div>
            </div>
         </div>
         <div class="card kpi-summary-card system-graph-card">
            <div class="kpi-summary-heading">
               <span class="material-symbols-rounded kpi-summary-icon" aria-hidden="true">monitoring</span>
               <div class="kpi-summary-title">{{ __("Control actions") }}</div>
            </div>
            <div class="card-body">
               <div class="kpi-summary-value" id="system-activity-value-control-actions">0</div>
               <div class="kpi-summary-chart" id="system-activity-chart-control-actions"></div>
            </div>
         </div>
@endif
@if($hasDepartmentRiskData)
         <div class="card kpi-summary-card system-graph-card system-bubble-card">
            <div class="kpi-summary-heading">
               <span class="material-symbols-rounded kpi-summary-icon" aria-hidden="true">monitoring</span>
               <div class="kpi-summary-title">{{ __("Risk management by department") }}</div>
            </div>
            <div class="card-body">
               <div id="riskmanagementcontainer" class="kpi-summary-chart"></div>
            </div>
         </div>
@endif
@if($hasRiskOwnerData)
         <div class="card kpi-summary-card system-graph-card system-bubble-card">
            <div class="kpi-summary-heading">
               <span class="material-symbols-rounded kpi-summary-icon" aria-hidden="true">monitoring</span>
               <div class="kpi-summary-title">{{ __("Risk management by risk owner") }}</div>
            </div>
            <div class="card-body">
               <div id="riskownercontainer" class="kpi-summary-chart"></div>
            </div>
         </div>
@endif
      </div>
   </div>
</div>


@endsection
