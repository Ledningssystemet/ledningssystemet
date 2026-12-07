<?php

namespace Ledningssystemet\Ledningssystemet\Console\Commands;

use Illuminate\Console\Command;

class MailSendstatus extends Command
{
   /**
    * The name and signature of the console command.
    *
    * @var string
    */
   protected $signature = 'ledningssystemet:sendstatusmail';

   /**
    * The console command description.
    *
    * @var string
    */
   protected $description = 'Send status email to all users';

   /**
    * Execute the console command.
    *
    * @return int
    */
   public function handle()
   {
      $this->info('Starting status E-mail transmission');

      foreach (\Ledningssystemet\Ledningssystemet\Models\User::where('enabled', 1)->get() as $user) {
         // Check if user wants email today
         $weekdays = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
         $today = $weekdays[intval(Date("w"))];
         $this->info('Today is ' . $today);

         $userprefs = $user->getUserCommunicationPreferences();

         if (!$userprefs[$today])
         {
            $this->info('Will not send to ' . $user->email . ' due to user preferences');
            continue;
         }

         $content = $user->getStatusEmailContent();

         if (0 == count($content['sections']) && 0 == count($content['dueItems']))
         {
            $this->info('Will not send to ' . $user->email . ' since there is nothing to report');
            continue;
         }

         $this->info('Sending to ' . $user->email);
         $user->sendStatusEmail($content);
      }

      $this->info('Status E-mail transmission complete');

      return Command::SUCCESS;
   }
}
