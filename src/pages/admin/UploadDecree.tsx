import React, { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Loader2, Upload, FileText, Plus, X } from 'lucide-react';
import { useCreateDecree } from '@/hooks/useDecrees';
import { toast } from 'sonner';
import { checkRequired, finishDocumentSave } from '@/lib/documentSave';
import apiClient from '@/lib/apiClient';
import { ApiResponse } from '@/types/api';
import { useTranslation } from 'react-i18next';
import SourceFields from '@/components/admin/SourceFields';

const DECREE_TYPES = ['APPOINTMENT', 'RELIEF', 'REDEPLOYMENT', 'ESTABLISHMENT', 'DISSOLUTION', 'RATIFICATION', 'OTHER'];

const UploadDecree: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const createDecreeMutation = useCreateDecree();

  const [formData, setFormData] = useState({
    decreeNumber: '',
    title: '',
    decreeType: 'APPOINTMENT',
    decreeDate: '',
    year: '',
    issuedBy: 'H.E. the President of the Republic of South Sudan',
    subject: '',
    summary: '',
    tags: '',
    language: 'English',
    sourceUrl: '',
    sourceProvenance: '',
    fullText: '',
    gazetteVolume: '',
    gazetteIssue: '',
    gazetteDate: '',
  });
  const [personnel, setPersonnel] = useState<string[]>(['']);
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [savingAction, setSavingAction] = useState<'DRAFT' | 'UNDER_REVIEW' | null>(null);
  const isUploading = savingAction !== null;

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSelectChange = (name: string, value: string) => {
    setFormData({ ...formData, [name]: value });
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) setPdfFile(e.target.files[0]);
  };

  const addPersonnelEntry = () => setPersonnel(prev => [...prev, '']);
  const removePersonnelEntry = (idx: number) => setPersonnel(prev => prev.filter((_, i) => i !== idx));
  const updatePersonnelEntry = (idx: number, value: string) =>
    setPersonnel(prev => prev.map((v, i) => (i === idx ? value : v)));

  const handleSave = async (status: 'DRAFT' | 'UNDER_REVIEW') => {
    if (!checkRequired([['Title', formData.title]])) return;
    // The DOM input is the source of truth: if it holds a file React state missed, use it.
    const file = pdfFile ?? fileInputRef.current?.files?.[0] ?? null;
    if (file && !pdfFile) setPdfFile(file);
    setSavingAction(status);
    try {
      let pdfUrl = '';
      if (file) {
        const fd = new FormData();
        fd.append('file', file);
        const uploadRes = await apiClient.post<ApiResponse<string>>('/files/upload', fd, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        pdfUrl = uploadRes.data.data || '';
      }

      const created = await createDecreeMutation.mutateAsync({
        decreeNumber: formData.decreeNumber || undefined,
        title: formData.title,
        decreeType: formData.decreeType,
        decreeDate: formData.decreeDate || undefined,
        year: Number(formData.year) || undefined,
        issuedBy: formData.issuedBy || undefined,
        subject: formData.subject || undefined,
        personnel: personnel.filter(p => p.trim()),
        summary: formData.summary || undefined,
        tags: formData.tags ? formData.tags.split(',').map(s => s.trim()).filter(Boolean) : undefined,
        language: formData.language,
        sourceUrl: formData.sourceUrl || undefined,
        sourceProvenance: formData.sourceProvenance || undefined,
        fullText: formData.fullText || undefined,
        pdfUrl: pdfUrl || undefined,
        gazetteVolume: formData.gazetteVolume || undefined,
        gazetteIssue: formData.gazetteIssue || undefined,
        gazetteDate: formData.gazetteDate || undefined,
        verificationStatus: status,
      });

      // The PDF was stored before the record was created, so only the review step remains.
      navigate(created?.id
        ? await finishDocumentSave({
            id: created.id,
            collection: 'decrees',
            editPath: `/admin/edit-decree/${created.id}`,
            doneTo: `/decrees/${created.id}`,
            status,
          })
        : '/admin/dashboard');
    } catch {
      toast.error(t('decrees.upload_error'));
    } finally {
      setSavingAction(null);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="container mx-auto px-4 py-8 max-w-3xl">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" /> {t('decrees.upload_title')}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={e => e.preventDefault()} className="space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="decreeNumber">{t('decrees.decree_number')}</Label>
                  <Input id="decreeNumber" name="decreeNumber" value={formData.decreeNumber} onChange={handleInputChange} placeholder="e.g. 01/2024" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="decreeType">{t('decrees.type')} *</Label>
                  <Select value={formData.decreeType} onValueChange={v => handleSelectChange('decreeType', v)}>
                    <SelectTrigger id="decreeType"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {DECREE_TYPES.map(tp => <SelectItem key={tp} value={tp}>{tp}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="title">{t('decrees.form_title')} *</Label>
                <Input id="title" name="title" required value={formData.title} onChange={handleInputChange} />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="decreeDate">{t('decrees.date')}</Label>
                  <Input id="decreeDate" name="decreeDate" type="date" value={formData.decreeDate} onChange={handleInputChange} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="year">{t('decrees.year')}</Label>
                  <Input id="year" name="year" type="number" value={formData.year} onChange={handleInputChange} />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="issuedBy">{t('decrees.issued_by')}</Label>
                <Input id="issuedBy" name="issuedBy" value={formData.issuedBy} onChange={handleInputChange} />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="subject">{t('decrees.subject')}</Label>
                <Input id="subject" name="subject" value={formData.subject} onChange={handleInputChange} />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label>{t('decrees.personnel')}</Label>
                  <Button type="button" variant="outline" size="sm" onClick={addPersonnelEntry}>
                    <Plus className="h-3.5 w-3.5 mr-1" /> {t('decrees.add_person')}
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">{t('decrees.personnel_hint')}</p>
                {personnel.map((entry, idx) => (
                  <div key={idx} className="flex gap-2 items-center">
                    <Input
                      value={entry}
                      onChange={e => updatePersonnelEntry(idx, e.target.value)}
                      placeholder={t('decrees.personnel_placeholder')}
                    />
                    {personnel.length > 1 && (
                      <Button type="button" variant="ghost" size="sm" onClick={() => removePersonnelEntry(idx)}>
                        <X className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                ))}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="summary">{t('decrees.summary')}</Label>
                <Textarea id="summary" name="summary" rows={3} value={formData.summary} onChange={handleInputChange} />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="fullText">{t('decrees.full_text')}</Label>
                <Textarea id="fullText" name="fullText" rows={8} value={formData.fullText} onChange={handleInputChange} />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="language">{t('decrees.language')}</Label>
                  <Select value={formData.language} onValueChange={v => handleSelectChange('language', v)}>
                    <SelectTrigger id="language"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="English">English</SelectItem>
                      <SelectItem value="Arabic">Arabic</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="tags">{t('decrees.tags_label')}</Label>
                  <Input id="tags" name="tags" value={formData.tags} onChange={handleInputChange} placeholder={t('decrees.tags_hint')} />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="gazetteVolume">{t('laws.gazette_volume')}</Label>
                  <Input id="gazetteVolume" name="gazetteVolume" value={formData.gazetteVolume} onChange={handleInputChange} placeholder="e.g. Vol. XV" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="gazetteIssue">{t('laws.gazette_issue')}</Label>
                  <Input id="gazetteIssue" name="gazetteIssue" value={formData.gazetteIssue} onChange={handleInputChange} placeholder="e.g. No. 23" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="gazetteDate">{t('laws.gazette_date')}</Label>
                  <Input id="gazetteDate" name="gazetteDate" type="date" value={formData.gazetteDate} onChange={handleInputChange} />
                </div>
              </div>

              <SourceFields sourceUrl={formData.sourceUrl} sourceProvenance={formData.sourceProvenance}
                onChange={handleInputChange} className="space-y-1.5" />

              <div className="space-y-1.5">
                <Label htmlFor="pdfFile">{t('laws.pdf_file')}</Label>
                <Input id="pdfFile" ref={fileInputRef} type="file" accept=".pdf" onChange={handleFileChange} />
                {pdfFile && <p className="text-xs text-muted-foreground">{pdfFile.name}</p>}
              </div>

              <div className="flex gap-3 pt-2">
                <Button type="button" variant="outline" disabled={isUploading}
                  onClick={() => handleSave('DRAFT')}>
                  {savingAction === 'DRAFT' ? (
                    <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> {t('common.saving')}</>
                  ) : (
                    <><Upload className="h-4 w-4 mr-2" />Save as Draft</>
                  )}
                </Button>
                <Button type="button" disabled={isUploading}
                  onClick={() => handleSave('UNDER_REVIEW')}>
                  {savingAction === 'UNDER_REVIEW' ? (
                    <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> {t('common.saving')}</>
                  ) : (
                    <>Submit for Review</>
                  )}
                </Button>
                <Button type="button" variant="outline" onClick={() => navigate('/admin/dashboard')}>{t('common.cancel')}</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </main>
      <Footer />
    </div>
  );
};

export default UploadDecree;
