import React, { useEffect, useState } from 'react';
import { refreshAfterDocumentChange } from '@/lib/queryClient';
import { useNavigate, useParams } from 'react-router-dom';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Loader2, Upload, FileWarning } from 'lucide-react';
import { useGetNoticeById, useUpdateNotice } from '@/hooks/useNotices';
import { CitationSearch } from '@/components/CitationSearch';
import apiClient from '@/lib/apiClient';
import { ApiResponse, CreateLegalNoticeRequest, LegalNotice } from '@/types/api';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/contexts/AuthContext';
import ReviewEditNotice from '@/components/admin/ReviewEditNotice';
import { editGuard } from '@/lib/reviewEditing';

interface EditNoticeForm {
  title: string;
  noticeNumber?: string;
  type?: string;
  publicationDate?: string;
  issuingAuthority?: string;
  ministry?: string;
  department?: string;
  gazetteVolume?: string;
  gazetteIssue?: string;
  gazetteDate?: string;
  effectiveDate?: string;
  summary?: string;
  tags?: string;
  relatedLaws?: string[];
  amendsLaws?: string[];
  status?: string;
  jurisdiction?: string;
  language?: string;
  sourceUrl?: string;
  sourceProvenance?: string;
}

const EditNotice: React.FC = () => {
  const { t } = useTranslation();
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: notice, isLoading } = useGetNoticeById(id || '');
  const { isAdmin } = useAuth();
  const guard = editGuard(notice?.verificationStatus, isAdmin());
  const updateMutation = useUpdateNotice();

  const [formData, setFormData] = useState<EditNoticeForm | null>(null);
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (notice) {
      setFormData({
        title: notice.title || '',
        noticeNumber: notice.noticeNumber || '',
        type: notice.type || 'Legal Notice',
        publicationDate: notice.publicationDate ? notice.publicationDate.split('T')[0] : '',
        issuingAuthority: notice.issuingAuthority || '',
        ministry: notice.ministry || '',
        department: notice.department || '',
        gazetteVolume: notice.gazetteVolume || '',
        gazetteIssue: notice.gazetteIssue || '',
        gazetteDate: notice.gazetteDate || '',
        effectiveDate: notice.effectiveDate ? notice.effectiveDate.split('T')[0] : '',
        summary: notice.summary || '',
        tags: (notice.tags || []).join(', '),
        relatedLaws: notice.relatedLaws || [],
        amendsLaws: notice.amendsLaws || [],
        status: notice.status || 'Active',
        jurisdiction: notice.jurisdiction || 'South Sudan',
        language: notice.language || 'English',
        sourceUrl: notice.sourceUrl || '',
        sourceProvenance: notice.sourceProvenance || '',
      });
    }
  }, [notice]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    if (!formData) return;
    const { name, value } = e.target as HTMLInputElement;
    setFormData({ ...formData, [name]: value });
  };
  const handleSelectChange = (name: string, value: string) =>
    setFormData(prev => (prev ? { ...prev, [name]: value } : prev));
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) setPdfFile(e.target.files[0]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (guard.locked) return;
    if (guard.confirm && !window.confirm(guard.confirm)) return;
    if (!id || !formData) return;
    setIsSaving(true);

    try {
      const payload: CreateLegalNoticeRequest = {
        // Fields this form does not edit: send the stored values back, because the
        // API copies every field over the record and would null the missing ones.
        pdfUrl: notice?.pdfUrl,
        htmlUrl: notice?.htmlUrl,
        frbrUri: notice?.frbrUri,
        fullText: notice?.fullText,
        noticeNumber: formData.noticeNumber || undefined,
        title: formData.title,
        type: formData.type,
        publicationDate: formData.publicationDate || undefined,
        issuingAuthority: formData.issuingAuthority,
        ministry: formData.ministry || undefined,
        department: formData.department || undefined,
        gazetteVolume: formData.gazetteVolume || undefined,
        gazetteIssue: formData.gazetteIssue || undefined,
        gazetteDate: formData.gazetteDate || undefined,
        effectiveDate: formData.effectiveDate || undefined,
        summary: formData.summary || undefined,
        tags: formData.tags ? formData.tags.split(',').map(s => s.trim()).filter(Boolean) : undefined,
        relatedLaws: formData.relatedLaws?.length ? formData.relatedLaws : undefined,
        amendsLaws: formData.amendsLaws?.length ? formData.amendsLaws : undefined,
        status: formData.status || undefined,
        jurisdiction: formData.jurisdiction || undefined,
        language: formData.language || undefined,
        sourceUrl: formData.sourceUrl || undefined,
        sourceProvenance: formData.sourceProvenance || undefined,
      };

      await updateMutation.mutateAsync({ id, data: payload });

      if (pdfFile) {
        const fd = new FormData();
        fd.append('file', pdfFile);
        await apiClient.post<ApiResponse<LegalNotice>>(`/upload/legal-notice/${id}`, fd, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        toast.success('PDF uploaded');
      }

      refreshAfterDocumentChange();
      navigate('/admin/dashboard');
    } catch (err: unknown) {
      const error = err as { response?: { data?: { message?: string } } };
      toast.error(error?.response?.data?.message || 'Failed to update notice');
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading || !formData) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <main className="container mx-auto px-4 py-12 flex items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <span className="ml-2">{t('admin.form.loading')}</span>
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="container mx-auto px-4 py-8">
        <div className="mb-6">
          <h1 className="text-3xl font-bold">{t('admin.edit.notice_title')}</h1>
        </div>
        <ReviewEditNotice guard={guard} />

        <Card>
          <CardHeader>
            <CardTitle>{t('admin.edit.notice_details')}</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="noticeNumber">{t('admin.form.notice_number')}</Label>
                  <Input id="noticeNumber" name="noticeNumber" value={formData.noticeNumber} onChange={handleInputChange} />
                </div>

                <div>
                  <Label htmlFor="type">{t('admin.form.type_required')}</Label>
                  <Select value={formData.type} onValueChange={(v) => handleSelectChange('type', v)}>
                    <SelectTrigger id="type"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Legal Notice">Legal Notice</SelectItem>
                      <SelectItem value="Gazette Notice">Gazette Notice</SelectItem>
                      <SelectItem value="Statutory Instrument">Statutory Instrument</SelectItem>
                      <SelectItem value="Regulation">Regulation</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="md:col-span-2">
                  <Label htmlFor="title">{t('admin.form.title_required')}</Label>
                  <Input id="title" name="title" value={formData.title} onChange={handleInputChange} required />
                </div>

                <div>
                  <Label htmlFor="publicationDate">{t('admin.form.publication_date')}</Label>
                  <Input id="publicationDate" name="publicationDate" type="date" value={formData.publicationDate} onChange={handleInputChange} />
                </div>

                <div>
                  <Label htmlFor="effectiveDate">{t('admin.form.effective_date')}</Label>
                  <Input id="effectiveDate" name="effectiveDate" type="date" value={formData.effectiveDate} onChange={handleInputChange} />
                </div>

                <div>
                  <Label htmlFor="issuingAuthority">{t('admin.form.issuing_authority_required')}</Label>
                  <Input id="issuingAuthority" name="issuingAuthority" value={formData.issuingAuthority} onChange={handleInputChange} required />
                </div>

                <div>
                  <Label htmlFor="ministry">{t('admin.form.ministry')}</Label>
                  <Input id="ministry" name="ministry" value={formData.ministry} onChange={handleInputChange} />
                </div>

                <div>
                  <Label htmlFor="department">{t('admin.form.department')}</Label>
                  <Input id="department" name="department" value={formData.department} onChange={handleInputChange} />
                </div>

                <div>
                  <Label htmlFor="gazetteVolume">{t('laws.gazette_volume')}</Label>
                  <Input id="gazetteVolume" name="gazetteVolume" value={formData.gazetteVolume} onChange={handleInputChange} placeholder="e.g. Vol. XV" />
                </div>

                <div>
                  <Label htmlFor="gazetteIssue">{t('admin.form.gazette_issue')}</Label>
                  <Input id="gazetteIssue" name="gazetteIssue" value={formData.gazetteIssue} onChange={handleInputChange} />
                </div>

                <div>
                  <Label htmlFor="gazetteDate">{t('laws.gazette_date')}</Label>
                  <Input id="gazetteDate" name="gazetteDate" type="date" value={formData.gazetteDate} onChange={handleInputChange} />
                </div>

                <div>
                  <Label htmlFor="status">{t('admin.form.status')}</Label>
                  <Select value={formData.status} onValueChange={(v) => handleSelectChange('status', v)}>
                    <SelectTrigger id="status"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Active">Active</SelectItem>
                      <SelectItem value="Repealed">Repealed</SelectItem>
                      <SelectItem value="Superseded">Superseded</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="md:col-span-2">
                  <Label htmlFor="summary">{t('admin.form.summary')}</Label>
                  <Textarea id="summary" name="summary" value={formData.summary} onChange={handleInputChange} rows={4} />
                </div>

                <div className="md:col-span-2">
                  <Label htmlFor="tags">{t('admin.form.tags_hint')}</Label>
                  <Input id="tags" name="tags" value={formData.tags} onChange={handleInputChange} />
                </div>

                <div>
                  <Label>{t('admin.form.related_laws')}</Label>
                  <CitationSearch
                    type="law"
                    value={formData.relatedLaws ?? []}
                    onChange={ids => setFormData(prev => prev ? { ...prev, relatedLaws: ids } : prev)}
                  />
                </div>

                <div>
                  <Label>{t('admin.form.amends_laws')}</Label>
                  <CitationSearch
                    type="law"
                    value={formData.amendsLaws ?? []}
                    onChange={ids => setFormData(prev => prev ? { ...prev, amendsLaws: ids } : prev)}
                    placeholder="Search for laws amended by this notice…"
                  />
                </div>

                <div className="md:col-span-2">
                  <Label htmlFor="sourceUrl">Source URL</Label>
                  <Input id="sourceUrl" name="sourceUrl" type="url" value={formData.sourceUrl} onChange={handleInputChange}
                    placeholder="https://gazette.gov.ss/..." />
                </div>

                <div className="md:col-span-2">
                  <Label htmlFor="sourceProvenance">Source Provenance</Label>
                  <Input id="sourceProvenance" name="sourceProvenance" value={formData.sourceProvenance} onChange={handleInputChange}
                    placeholder="e.g. Official Gazette of South Sudan, Vol. XV No. 23, 12 March 2019" />
                </div>

                <div className="md:col-span-2">
                  <Label htmlFor="pdfFile">{t('admin.form.replace_pdf')}</Label>
                  <div className="mt-2">
                    <Input id="pdfFile" type="file" accept=".pdf" onChange={handleFileChange} className="cursor-pointer" />
                    {pdfFile && (
                      <div className="mt-2 flex items-center text-sm text-muted-foreground">
                        <FileWarning className="h-4 w-4 mr-2" />
                        {pdfFile.name} ({(pdfFile.size / 1024 / 1024).toFixed(2)} MB)
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex gap-4">
                <Button type="submit" disabled={isSaving || guard.locked}>
                  {isSaving ? (
                    <><Loader2 className="mr-2 h-4 w-4 animate-spin" />{t('admin.form.saving')}</>
                  ) : (
                    <><Upload className="mr-2 h-4 w-4" />{t('admin.form.save_changes')}</>
                  )}
                </Button>
                <Button type="button" variant="outline" onClick={() => navigate('/admin/dashboard')}>
                  {t('admin.form.cancel')}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </main>
      <Footer />
    </div>
  );
};

export default EditNotice;
