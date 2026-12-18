@extends('layouts.master')

@section('container')
    <user-dashboard data-props="{{ json_encode(['userId' => (int) auth()->id(), 'userName' => auth()->user()->name]) }}"></user-dashboard>
@endsection
