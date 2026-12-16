<?php

namespace Ledningssystemet\Ledningssystemet\Support;

use Dompdf\Dompdf;

class PdfRenderer
{
    public static function render(string $view, array $data): string
    {
        $pdf = new Dompdf(['defaultFont' => 'DejaVu Sans']);
        $pdf->loadHtml(view($view, $data)->render(), 'UTF-8');
        $pdf->setPaper('A4');
        $pdf->render();

        return $pdf->output();
    }
}
