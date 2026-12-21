#!/usr/bin/perl
# Copia los fragmentos de _partials/ dentro de cada página, entre los marcadores
#   <!-- bxf:NOMBRE --> ... <!-- /bxf:NOMBRE -->
# Así la cabecera, el pie y el <head> común se editan en un solo sitio.
# Uso (desde la raíz del repo):  perl scripts/sync-partials.pl
use strict; use warnings;
my %partial;
for my $f (glob('_partials/*.html')) {
  my ($name) = $f =~ m{([^/]+)\.html$};
  open my $fh, '<:raw', $f or die "$f: $!"; local $/; $partial{$name} = <$fh>; close $fh;
  $partial{$name} =~ s/\r\n/\n/g; $partial{$name} =~ s/\s+\z/\n/;
}
for my $page (glob('*.html'), glob('_layouts/*.html')) {
  open my $fh, '<:raw', $page or die "$page: $!"; local $/; my $html = <$fh>; close $fh;
  my $crlf = $html =~ /\r\n/ ? 1 : 0; $html =~ s/\r\n/\n/g;
  my $n = 0;
  for my $name (keys %partial) {
    $n += ($html =~ s{([ \t]*)<!-- bxf:\Q$name\E -->.*?<!-- /bxf:\Q$name\E -->}{$1<!-- bxf:$name -->\n$partial{$name}$1<!-- /bxf:$name -->}gs);
  }
  next unless $n;
  $html =~ s/\n/\r\n/g if $crlf;
  open my $out, '>:raw', $page or die "$page: $!"; print $out $html; close $out;
  print "$page: $n fragmento(s)\n";
}
